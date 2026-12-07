import { randomUUID } from 'expo-crypto';
import { db } from '../client';
import { assertAdminRole } from '../roleGuard';
import type { UserRole } from '../../state/role';
import type { WorkspaceId } from '../../constants/workspaces';
import { bumpDataVersion } from '../../state/data';
import { isFutureDate } from '../../utils/date';

export type VendorShopId = 'shop_vastralaya' | 'shop_sarees' | 'both';
export type VendorLedgerType = 'purchase' | 'payment';
export interface Vendor { id: string; shop_id: VendorShopId; name: string; phone: string | null; opening_due: number; pending_due: number; }
export interface VendorLedgerEntry { id: string; vendor_id: string; shop_id: WorkspaceId; entry_type: VendorLedgerType; amount: number; payment_mode: 'cash' | 'online' | null; bill_photo_uri: string | null; note: string | null; entry_date: string; }

const audit = (role: UserRole) => ({ by: role === 'admin' ? 'Me' : 'FM', role, now: new Date().toISOString() });

export function getVendors(shopId: WorkspaceId): Vendor[] {
  return db.getAllSync<Vendor>(`SELECT v.id, v.shop_id, v.name, v.phone, v.opening_due,
    v.opening_due + COALESCE(SUM(CASE WHEN l.entry_type = 'purchase' THEN l.amount WHEN l.entry_type = 'payment' THEN -l.amount ELSE 0 END), 0) AS pending_due
    FROM vendors v LEFT JOIN vendor_ledger l ON l.vendor_id = v.id AND l.is_deleted = 0
    WHERE v.is_deleted = 0 AND (v.shop_id = ? OR v.shop_id = 'both') GROUP BY v.id ORDER BY v.name COLLATE NOCASE`, shopId);
}
export function getTotalPendingVendorDues(): number {
  return Number(db.getFirstSync<{ total: number }>(`SELECT COALESCE(SUM(v.opening_due + COALESCE((SELECT SUM(CASE WHEN entry_type = 'purchase' THEN amount WHEN entry_type = 'payment' THEN -amount ELSE 0 END) FROM vendor_ledger WHERE vendor_id = v.id AND is_deleted = 0), 0)), 0) AS total FROM vendors v WHERE v.is_deleted = 0 AND v.shop_id IN ('shop_vastralaya', 'shop_sarees', 'both')`)?.total ?? 0);
}

export function getVendor(vendorId: string): Vendor | null {
  return db.getFirstSync<Vendor>(`SELECT v.id, v.shop_id, v.name, v.phone, v.opening_due,
    v.opening_due + COALESCE(SUM(CASE WHEN l.entry_type = 'purchase' THEN l.amount WHEN l.entry_type = 'payment' THEN -l.amount ELSE 0 END), 0) AS pending_due
    FROM vendors v LEFT JOIN vendor_ledger l ON l.vendor_id = v.id AND l.is_deleted = 0 WHERE v.id = ? AND v.is_deleted = 0 GROUP BY v.id`, vendorId) ?? null;
}

export function createVendor(input: { shopId: VendorShopId; name: string; phone?: string; openingDue: number; role: UserRole }): string {
  assertAdminRole(input.role); const id = randomUUID(); const { by, role, now } = audit(input.role);
  db.runSync(`INSERT INTO vendors (id, shop_id, name, phone, opening_due, created_by, created_by_role, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`, id, input.shopId, input.name.trim(), input.phone?.trim() || null, input.openingDue, by, role, now, now); bumpDataVersion(); return id;
}

export function addVendorLedger(input: { vendorId: string; shopId: WorkspaceId; entryType: VendorLedgerType; amount: number; paymentMode?: 'cash' | 'online'; billPhotoUri?: string; note?: string; entryDate: string; role: UserRole }): void {
  if (isFutureDate(input.entryDate)) throw new Error('Future-dated entries are not allowed.');
  const { by, role, now } = audit(input.role);
  db.runSync(`INSERT INTO vendor_ledger (id, vendor_id, shop_id, entry_type, amount, payment_mode, bill_photo_uri, note, entry_date, created_by, created_by_role, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, randomUUID(), input.vendorId, input.shopId, input.entryType, input.amount, input.paymentMode ?? null, input.billPhotoUri ?? null, input.note?.trim() || null, input.entryDate, by, role, now, now); bumpDataVersion();
}

export function getVendorPassbook(vendorId: string, from: string, to: string): VendorLedgerEntry[] {
  return db.getAllSync<VendorLedgerEntry>(`SELECT id, vendor_id, shop_id, entry_type, amount, payment_mode, bill_photo_uri, note, entry_date FROM vendor_ledger WHERE vendor_id = ? AND entry_date BETWEEN ? AND ? AND is_deleted = 0 ORDER BY entry_date DESC, created_at DESC`, vendorId, from, to);
}
