import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import { AppState, AppStateStatus } from 'react-native';
import { create } from 'zustand';
import { supabase } from '../lib/supabase';
import { db } from './client';
import { useRoleStore } from '../state/role';
import { bumpDataVersion } from '../state/data';

const PUSH_ORDER = ['vendors', 'vendor_ledger', 'workers', 'worker_attendance', 'worker_ledger', 'worker_settlements', 'transactions'] as const;
type SyncTable = typeof PUSH_ORDER[number];
type SyncStatus = 'synced' | 'syncing' | 'offline';
interface SyncState { status: SyncStatus; pendingCount: number; set: (state: Partial<SyncState>) => void; }
export const useSyncStore = create<SyncState>((set) => ({ status: 'offline', pendingCount: 0, set: (state) => set(state) }));
const now = () => new Date().toISOString();
const isUuid = (value: unknown) => typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
const localTables = [...PUSH_ORDER];
let syncPaused = false;

function pendingCount(): number { return localTables.reduce((total, table) => total + Number(db.getFirstSync<{ count: number }>(`SELECT COUNT(*) AS count FROM ${table} WHERE sync_status = 'pending'` )?.count ?? 0), 0); }
function mapForRemote(row: Record<string, unknown>): Record<string, unknown> { const { sync_status: _syncStatus, ...remote } = row; if ('is_deleted' in remote) remote.is_deleted = remote.is_deleted === 1; if ('is_active' in remote) remote.is_active = remote.is_active === 1; return remote; }
function mapForLocal(row: Record<string, unknown>): Record<string, unknown> { const local = { ...row, sync_status: 'synced' }; if ('is_deleted' in local) local.is_deleted = local.is_deleted ? 1 : 0; if ('is_active' in local) local.is_active = local.is_active ? 1 : 0; return local; }

async function uploadBill(row: Record<string, unknown>, userId: string): Promise<Record<string, unknown>> {
  const uri = row.bill_photo_uri; if (typeof uri !== 'string' || !uri.startsWith('file://')) return row;
  const response = await fetch(uri); const bytes = await response.arrayBuffer(); const path = `${userId}/${String(row.id)}.jpg`;
  const result = await supabase.storage.from('vendor-bills').upload(path, bytes, { contentType: 'image/jpeg', upsert: true }); if (result.error) throw result.error;
  db.runSync('UPDATE vendor_ledger SET bill_photo_uri = ?, updated_at = ? WHERE id = ?', path, now(), row.id as string); return { ...row, bill_photo_uri: path };
}

async function remapLegacyCreators(userId: string, role: string): Promise<void> {
  for (const table of localTables) db.runSync(`UPDATE ${table} SET created_by = ?, created_by_role = ?, updated_at = ? WHERE created_by IN ('Me', 'FM')`, userId, role, now());
}
async function push(): Promise<void> {
  const profile = useRoleStore.getState().profile; if (!profile) return;
  await remapLegacyCreators(profile.id, profile.role);
  for (const table of PUSH_ORDER) {
    const rows = db.getAllSync<Record<string, unknown>>(`SELECT * FROM ${table} WHERE sync_status IN ('pending', 'error') ORDER BY updated_at ASC`);
    for (let row of rows) {
      if (!isUuid(row.created_by)) { db.runSync(`UPDATE ${table} SET sync_status = 'error' WHERE id = ?`, row.id as string); continue; }
      if (table === 'vendor_ledger') row = await uploadBill(row, profile.id);
      const result = await (supabase.from(table).upsert(mapForRemote(row), { onConflict: 'id' }) as unknown as Promise<{ error: Error | null }>);
      if (result.error) { db.runSync(`UPDATE ${table} SET sync_status = 'error' WHERE id = ?`, row.id as string); throw result.error; }
      db.runSync(`UPDATE ${table} SET sync_status = 'synced' WHERE id = ?`, row.id as string);
    }
  }
}
async function pull(): Promise<void> {
  const last = await AsyncStorage.getItem('khatabook.last_pulled_at') ?? '1970-01-01T00:00:00.000Z'; let newest = last;
  for (const table of PUSH_ORDER) {
    const response = await supabase.from(table).select('*').gt('updated_at', last).order('updated_at', { ascending: true }); if (response.error) throw response.error;
    for (const remote of (response.data ?? []) as Record<string, unknown>[]) {
      const localExisting = db.getFirstSync<{ updated_at: string }>(`SELECT updated_at FROM ${table} WHERE id = ?`, remote.id as string);
      const pendingLocal = db.getFirstSync<{ sync_status: string; updated_at: string }>(`SELECT sync_status, updated_at FROM ${table} WHERE id = ?`, remote.id as string);
      if (pendingLocal?.sync_status === 'pending' || pendingLocal?.sync_status === 'error') continue;
      if (localExisting?.updated_at && localExisting.updated_at >= String(remote.updated_at)) continue;
      const local = mapForLocal(remote); const columns = Object.keys(local); const values = columns.map((column) => local[column]);
      db.runSync(`INSERT OR REPLACE INTO ${table} (${columns.join(',')}) VALUES (${columns.map(() => '?').join(',')})`, ...(values as any[]));
      if (typeof remote.updated_at === 'string' && remote.updated_at > newest) newest = remote.updated_at;
    }
  }
  await AsyncStorage.setItem('khatab.last_pulled_at', newest);
  bumpDataVersion();
}
export function pauseSync(): void { syncPaused = true; }
export function resumeSync(): void { syncPaused = false; void syncNow(); }
export async function syncNow(): Promise<void> { if (syncPaused) return; const net = await NetInfo.fetch(); const store = useSyncStore.getState(); store.set({ pendingCount: pendingCount(), status: net.isConnected ? 'syncing' : 'offline' }); if (!net.isConnected || !useRoleStore.getState().profile) return; try { await push(); await pull(); store.set({ status: 'synced', pendingCount: pendingCount() }); } catch { store.set({ status: 'offline', pendingCount: pendingCount() }); } }
export function startSyncEngine(): () => void { let active = true; const onNet = NetInfo.addEventListener((state) => { if (active && state.isConnected) void syncNow(); }); const onApp = (state: AppStateStatus) => { if (state === 'active') void syncNow(); }; const appSub = AppState.addEventListener('change', onApp); void syncNow(); return () => { active = false; onNet(); appSub.remove(); }; }
export { isUuid };
