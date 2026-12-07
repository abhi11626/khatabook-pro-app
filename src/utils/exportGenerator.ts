import { Alert } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import type { WorkspaceId } from '../constants/workspaces';
import { WORKSPACES } from '../constants/workspaces';

export interface StatementRow { date: string; cash: number; online: number; expenses: number; }
export interface VendorExportEntry { date: string; type: 'purchase' | 'payment'; amount: number; paymentMode?: string | null; note?: string | null; }
export interface SalarySlipData { workerName: string; month: string; baseSalary: number; totalOffs: number; unusedOffBonus: number; offDeduction: number; goodsCostTotal: number; currentMonthAdvance: number; carryForwardBefore: number; carryForwardDeducted: number; carryForwardAfter: number; finalPayout: number; paymentMode: string; }
const money = (value: number) => { const sign = value < 0 ? '-' : ''; return `${sign}₹${Math.abs(value).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`; };
const esc = (value: unknown) => String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const csv = (value: unknown) => { const text = String(value ?? ''); return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text; };
const styles = `<style>body{font-family:Arial,sans-serif;color:#172033;padding:24px}h1{margin-bottom:4px}h2{color:#475569;font-size:16px}table{width:100%;border-collapse:collapse;margin-top:18px}th,td{border:1px solid #CBD5E1;padding:8px;text-align:right}th:first-child,td:first-child{text-align:left}th{background:#F1F5F9}.total{font-weight:bold;background:#E2E8F0}.summary{margin-top:18px;display:flex;gap:28px}.muted{color:#64748B}</style>`;
const table = (headers: string[], rows: string[][]) => `<table><thead><tr>${headers.map((header) => `<th>${esc(header)}</th>`).join('')}</tr></thead><tbody>${rows.map((row) => `<tr>${row.map((cell) => `<td>${cell}</td>`).join('')}</tr>`).join('')}</tbody></table>`;

export function workspaceStatementCsv(workspaceId: WorkspaceId, from: string, to: string, rows: StatementRow[]): string {
  const name = WORKSPACES[workspaceId].name; const totalCash = rows.reduce((sum, row) => sum + row.cash, 0); const totalOnline = rows.reduce((sum, row) => sum + row.online, 0); const totalExpenses = rows.reduce((sum, row) => sum + row.expenses, 0);
  return [['Workspace', name], ['Date range', `${from} to ${to}`], [], ['Date', 'Cash (₹)', 'Online (₹)', 'Expenses (₹)', 'Net balance (₹)'], ...rows.map((row) => [row.date, row.cash.toFixed(2), row.online.toFixed(2), row.expenses.toFixed(2), (row.cash + row.online - row.expenses).toFixed(2)]), ['Period totals', totalCash.toFixed(2), totalOnline.toFixed(2), totalExpenses.toFixed(2), (totalCash + totalOnline - totalExpenses).toFixed(2)]].map((row) => row.map(csv).join(',')).join('\n');
}
export function workspaceStatementHtml(workspaceId: WorkspaceId, from: string, to: string, rows: StatementRow[]): string {
  const name = WORKSPACES[workspaceId].name; const cash = rows.reduce((sum, row) => sum + row.cash, 0); const online = rows.reduce((sum, row) => sum + row.online, 0); const expenses = rows.reduce((sum, row) => sum + row.expenses, 0);
  return `${styles}<h1>${esc(name)}</h1><div class="muted">Date range: ${esc(from)} to ${esc(to)}</div>${table(['Date', 'Cash (₹)', 'Online (₹)', 'Expenses (₹)', 'Net balance (₹)'], rows.map((row) => [esc(row.date), money(row.cash), money(row.online), money(row.expenses), money(row.cash + row.online - row.expenses)]).concat([['<b>Period totals</b>', `<b>${money(cash)}</b>`, `<b>${money(online)}</b>`, `<b>${money(expenses)}</b>`, `<b>${money(cash + online - expenses)}</b>`]]))}`;
}

export function vendorPassbookCsv(vendorName: string, shopName: string, openingDue: number, from: string, to: string, entries: VendorExportEntry[]): string { let balance = openingDue; const ordered = [...entries].sort((a, b) => a.date.localeCompare(b.date)); const lines = [['Vendor', vendorName], ['Shop', shopName], ['Opening due', openingDue.toFixed(2)], ['Date range', `${from} to ${to}`], [], ['Date', 'Type', 'Payment mode', 'Amount (₹)', 'Running balance (₹)', 'Note']]; for (const entry of ordered) { balance += entry.type === 'purchase' ? entry.amount : -entry.amount; lines.push([entry.date, entry.type, entry.paymentMode ?? '', entry.amount.toFixed(2), balance.toFixed(2), entry.note ?? '']); } lines.push([], ['Final Pending Due', balance.toFixed(2)]); return lines.map((line) => line.map(csv).join(',')).join('\n'); }
export function vendorPassbookHtml(vendorName: string, shopName: string, openingDue: number, from: string, to: string, entries: VendorExportEntry[]): string { let balance = openingDue; const ordered = [...entries].sort((a, b) => a.date.localeCompare(b.date)); const body = ordered.map((entry) => { balance += entry.type === 'purchase' ? entry.amount : -entry.amount; return [esc(entry.date), esc(entry.type === 'purchase' ? 'Purchase bill' : 'Partial payment'), esc(entry.paymentMode), money(entry.amount), money(balance), esc(entry.note)]; }); return `${styles}<h1>Vendor Khata: ${esc(vendorName)}</h1><h2>${esc(shopName)} · ${esc(from)} to ${esc(to)}</h2><div>Opening due: <b>${money(openingDue)}</b></div>${table(['Date', 'Type', 'Payment mode', 'Amount (₹)', 'Running balance (₹)', 'Note'], body)}<h2>Final Pending Due: ${money(balance)}</h2>`; }

export function salarySlipHtml(data: SalarySlipData): string { const adjustment = data.unusedOffBonus > 0 ? `<tr><td>Unused Off Bonus (+₹)</td><td>${money(data.unusedOffBonus)}</td></tr>` : data.offDeduction > 0 ? `<tr><td>Excess Off Deduction (-₹)</td><td>-${money(data.offDeduction)}</td></tr>` : '<tr><td>Off adjustment</td><td>₹0.00</td></tr>'; return `${styles}<h1>Salary Slip</h1><h2>${esc(data.workerName)} · ${esc(data.month)}</h2>${table(['Component', 'Amount'], [['Base salary', money(data.baseSalary)], ['Total offs', data.totalOffs.toFixed(1)], ...[], ['Unused Off Bonus (+₹)', data.unusedOffBonus > 0 ? money(data.unusedOffBonus) : '₹0.00'], ['Excess Off Deduction (-₹)', data.offDeduction > 0 ? `-${money(data.offDeduction)}` : '₹0.00'], ['Shop goods (cost price)', `-${money(data.goodsCostTotal)}`], ['Current-month advance', `-${money(data.currentMonthAdvance)}`], ['Carry-forward before', money(data.carryForwardBefore)], ['Carry-forward deducted', `-${money(data.carryForwardDeducted)}`], ['Carry-forward remaining', money(data.carryForwardAfter)], ['Final payout', `<b>${money(data.finalPayout)}</b>`], ['Payment mode', esc(data.paymentMode)]])}`.replace('<tr><td>Unused Off Bonus (+₹)</td><td>₹0.00</td></tr><tr><td>Excess Off Deduction (-₹)</td><td>₹0.00</td></tr>', adjustment);
}
const safeFileName = (name: string, extension: '.pdf' | '.csv'): string => {
  const sanitized = name.replace(/[\s/:]+/g, '_').replace(/[^a-zA-Z0-9_.-]/g, '_');
  return sanitized.toLowerCase().endsWith(extension) ? sanitized : `${sanitized}${extension}`;
};
const shareDirectory = (): string => {
  const baseDir = FileSystem.cacheDirectory ?? FileSystem.documentDirectory;
  if (!baseDir) throw new Error('No writable app storage directory is available.');
  return baseDir.endsWith('/') ? baseDir : `${baseDir}/`;
};

export async function sharePdf(html: string, fileName: string): Promise<void> {
  const { uri, base64 } = await Print.printToFileAsync({ html, base64: true });
  const targetUri = `${shareDirectory()}${safeFileName(fileName, '.pdf')}`;
  if (base64) {
    await FileSystem.writeAsStringAsync(targetUri, base64, { encoding: FileSystem.EncodingType.Base64 });
  } else {
    await FileSystem.copyAsync({ from: uri, to: targetUri });
  }
  if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing is not available on this device.');
  await Sharing.shareAsync(targetUri, { mimeType: 'application/pdf', UTI: '.pdf', dialogTitle: 'Share PDF' });
}

export async function downloadPdfToDevice(html: string, fileName: string): Promise<void> {
  const { base64 } = await Print.printToFileAsync({ html, base64: true });
  if (!base64) throw new Error('PDF data was not generated.');
  const permission = await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync();
  if (!permission.granted) throw new Error('Folder permission was not granted.');
  const fileUri = await FileSystem.StorageAccessFramework.createFileAsync(permission.directoryUri, safeFileName(fileName, '.pdf'), 'application/pdf');
  await FileSystem.writeAsStringAsync(fileUri, base64, { encoding: FileSystem.EncodingType.Base64 });
  Alert.alert('Downloaded', 'PDF saved to your device folder.');
}

export async function shareCsv(content: string, fileName: string): Promise<void> {
  const targetUri = `${shareDirectory()}${safeFileName(fileName, '.csv')}`;
  await FileSystem.writeAsStringAsync(targetUri, content, { encoding: FileSystem.EncodingType.UTF8 });
  if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing is not available on this device.');
  await Sharing.shareAsync(targetUri, { mimeType: 'text/csv', dialogTitle: 'Share CSV' });
}
