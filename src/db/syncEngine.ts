import AsyncStorage from "@react-native-async-storage/async-storage";
import NetInfo from "@react-native-community/netinfo";
import { AppState, AppStateStatus } from "react-native";
import { File } from "expo-file-system";
import { create } from "zustand";
import { supabase } from "../lib/supabase";
import { bumpDataVersion } from "../state/data";
import { useRoleStore } from "../state/role";
import { db } from "./client";

const PUSH_ORDER = [
  "vendors",
  "vendor_ledger",
  "workers",
  "worker_attendance",
  "worker_ledger",
  "worker_settlements",
  "transactions",
] as const;

type SyncTable = (typeof PUSH_ORDER)[number];
type SyncStatus = "synced" | "syncing" | "offline";

interface SyncState {
  status: SyncStatus;
  pendingCount: number;
  lastError: string | null;
  set: (state: Partial<SyncState>) => void;
}

export const useSyncStore = create<SyncState>((set) => ({
  status: "offline",
  pendingCount: 0,
  lastError: null,
  set: (state) => set(state),
}));

const LAST_PULLED_KEY = "khatabook.last_pulled_at";
const now = () => new Date().toISOString();
const isUuid = (value: unknown) =>
  typeof value === "string" &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value,
  );

const localTables = [...PUSH_ORDER];
const localColumnsCache = new Map<SyncTable, Set<string>>();
let syncPaused = false;
let isSyncing = false;

function formatError(err: unknown): string {
  if (err && typeof err === "object" && "message" in err) {
    return String((err as { message: unknown }).message);
  }
  return String(err);
}

function getLocalColumns(table: SyncTable): Set<string> {
  const cached = localColumnsCache.get(table);
  if (cached) return cached;
  const info = db.getAllSync<{ name: string }>(`PRAGMA table_info(${table})`);
  const cols = new Set(info.map((c) => c.name));
  localColumnsCache.set(table, cols);
  return cols;
}

function pendingCount(): number {
  return localTables.reduce(
    (total, table) =>
      total +
      Number(
        db.getFirstSync<{ count: number }>(
          `SELECT COUNT(*) AS count FROM ${table} WHERE sync_status IN ('pending', 'error')`,
        )?.count ?? 0,
      ),
    0,
  );
}

function mapForRemote(row: Record<string, unknown>): Record<string, unknown> {
  const { sync_status: _syncStatus, ...remote } = row;
  if ("is_deleted" in remote) remote.is_deleted = remote.is_deleted === 1;
  if ("is_active" in remote) remote.is_active = remote.is_active === 1;
  return remote;
}

function mapForLocal(row: Record<string, unknown>): Record<string, unknown> {
  const local = { ...row, sync_status: "synced" };
  if ("is_deleted" in local) local.is_deleted = local.is_deleted ? 1 : 0;
  if ("is_active" in local) local.is_active = local.is_active ? 1 : 0;
  return local;
}

async function uploadBill(
  row: Record<string, unknown>,
  userId: string,
): Promise<Record<string, unknown>> {
  const uri = row.bill_photo_uri;
  if (typeof uri !== "string" || !uri.startsWith("file://")) return row;
  try {
    const bytes = await new File(uri).arrayBuffer();
    const path = `${userId}/${String(row.id)}.jpg`;
    const result = await supabase.storage
      .from("vendor-bills")
      .upload(path, bytes, { contentType: "image/jpeg", upsert: true });
    if (result.error) throw result.error;
    db.runSync(
      "UPDATE vendor_ledger SET bill_photo_uri = ?, updated_at = ? WHERE id = ?",
      path,
      now(),
      row.id as string,
    );
    return { ...row, bill_photo_uri: path };
  } catch (error) {
    console.error("[vendor-bills upload failed]", error);
    throw error;
  }
}
async function remapLegacyCreators(
  userId: string,
  role: string,
): Promise<void> {
  for (const table of localTables) {
    db.runSync(
      `UPDATE ${table}
       SET created_by = ?, created_by_role = ?, updated_at = ?
       WHERE created_by IS NULL OR created_by = '' OR created_by IN ('Me', 'FM')`,
      userId,
      role,
      now(),
    );
  }
}

async function push(): Promise<void> {
  const profile = useRoleStore.getState().profile;
  if (!profile) return;
  await remapLegacyCreators(profile.id, profile.role);

  for (const table of PUSH_ORDER) {
    const rows = db.getAllSync<Record<string, unknown>>(
      `SELECT * FROM ${table} WHERE sync_status IN ('pending', 'error') ORDER BY updated_at ASC`,
    );
    for (let row of rows) {
      if (!isUuid(row.created_by)) {
        db.runSync(
          `UPDATE ${table} SET created_by = ?, created_by_role = ?, updated_at = ? WHERE id = ?`,
          profile.id,
          profile.role,
          now(),
          row.id as string,
        );
        row = { ...row, created_by: profile.id, created_by_role: profile.role };
      }
      if (table === "vendor_ledger") row = await uploadBill(row, profile.id);

      const result = await (supabase
        .from(table)
        .upsert(mapForRemote(row), { onConflict: "id" }) as unknown as Promise<{
        error: { code?: string; message?: string } | null;
      }>);

      if (
        result.error?.code === "23505" &&
        (table === "worker_attendance" || table === "worker_settlements")
      ) {
        const keyCol =
          table === "worker_attendance"
            ? "attendance_date"
            : "settlement_month";
        let query = supabase
          .from(table)
          .select("id")
          .eq("worker_id", row.worker_id)
          .eq(keyCol, row[keyCol]);
        if ("is_deleted" in row) {
          query = query.order("is_deleted", { ascending: true });
        }
        const lookup = await query.limit(1);
        const existingId = (lookup.data as { id: string }[] | null)?.[0]?.id;

        if (existingId) {
          const retry = await (supabase
            .from(table)
            .upsert(
              { ...mapForRemote(row), id: existingId },
              { onConflict: "id" },
            ) as unknown as Promise<{ error: unknown }>);

          if (!retry.error) {
            const syncedRow: Record<string, unknown> = {
              ...row,
              id: existingId,
              sync_status: "synced",
            };
            const cols = Object.keys(syncedRow);
            const vals = cols.map((c) => syncedRow[c]);
            db.withTransactionSync(() => {
              if (existingId !== row.id) {
                db.runSync(
                  `DELETE FROM ${table} WHERE id = ?`,
                  row.id as string,
                );
              }
              db.runSync(
                `INSERT OR REPLACE INTO ${table} (${cols.join(",")}) VALUES (${cols.map(() => "?").join(",")})`,
                ...(vals as any[]),
              );
            });
            continue;
          }
        }
      }

      if (result.error) {
        console.error(
          `[SyncEngine] PUSH failed on ${table}:`,
          result.error,
          row,
        );
        db.runSync(
          `UPDATE ${table} SET sync_status = 'error' WHERE id = ?`,
          row.id as string,
        );
        throw new Error(`Push ${table}: ${formatError(result.error)}`);
      }

      db.runSync(
        `UPDATE ${table} SET sync_status = 'synced' WHERE id = ?`,
        row.id as string,
      );
    }
  }
}

async function pull(): Promise<void> {
  const last =
    (await AsyncStorage.getItem(LAST_PULLED_KEY)) ?? "1970-01-01T00:00:00.000Z";
  let newest = last;

  for (const table of PUSH_ORDER) {
    const response = await supabase
      .from(table)
      .select("*")
      .gt("updated_at", last)
      .order("updated_at", { ascending: true });

    if (response.error) {
      console.error(`[SyncEngine] PULL failed on ${table}:`, response.error);
      throw new Error(`Pull ${table}:${formatError(response.error)}`);
    }

    const validColumns = getLocalColumns(table);

    for (const remote of (response.data ?? []) as Record<string, unknown>[]) {
      const existing = db.getFirstSync<{
        sync_status: string;
        updated_at: string;
      }>(
        `SELECT sync_status, updated_at FROM ${table} WHERE id = ?`,
        remote.id as string,
      );

      if (
        existing?.sync_status === "pending" ||
        existing?.sync_status === "error"
      ) {
        continue;
      }
      if (
        existing?.updated_at &&
        existing.updated_at >= String(remote.updated_at)
      ) {
        continue;
      }

      const local = mapForLocal(remote);
      const columns = Object.keys(local).filter((col) => validColumns.has(col));
      if (columns.length === 0) continue;
      const values = columns.map((column) => local[column]);

      db.runSync(
        `INSERT OR REPLACE INTO ${table} (${columns.join(",")}) VALUES (${columns.map(() => "?").join(",")})`,
        ...(values as any[]),
      );

      if (typeof remote.updated_at === "string" && remote.updated_at > newest) {
        newest = remote.updated_at;
      }
    }
  }

  await AsyncStorage.setItem(LAST_PULLED_KEY, newest);
  bumpDataVersion();
}

export function pauseSync(): void {
  syncPaused = true;
}

export function resumeSync(): void {
  syncPaused = false;
  void syncNow();
}

export async function syncNow(): Promise<void> {
  if (syncPaused || isSyncing) return;
  const net = await NetInfo.fetch();
  const store = useSyncStore.getState();

  if (net.isConnected === false) {
    store.set({ status: "offline", pendingCount: pendingCount() });
    return;
  }
  if (!useRoleStore.getState().profile) {
    store.set({ status: "offline", pendingCount: pendingCount() });
    return;
  }

  isSyncing = true;
  store.set({
    pendingCount: pendingCount(),
    status: "syncing",
    lastError: null,
  });

  try {
    await push();
    await pull();
    store.set({
      status: "synced",
      pendingCount: pendingCount(),
      lastError: null,
    });
  } catch (err) {
    const message = formatError(err);
    console.error("[SyncEngine] Sync failed:", message);
    store.set({
      status: "offline",
      pendingCount: pendingCount(),
      lastError: message,
    });
  } finally {
    isSyncing = false;
  }
}

export function startSyncEngine(): () => void {
  let active = true;
  const onNet = NetInfo.addEventListener((state) => {
    if (active && state.isConnected) void syncNow();
  });
  const onApp = (state: AppStateStatus) => {
    if (state === "active") void syncNow();
  };
  const appSub = AppState.addEventListener("change", onApp);
  void syncNow();
  return () => {
    active = false;
    onNet();
    appSub.remove();
  };
}

export { isUuid };
