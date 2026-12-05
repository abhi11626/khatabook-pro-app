function pad(value: number): string { return String(value).padStart(2, '0'); }
function formatLocalDate(date: Date): string { return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`; }
export function getLocalToday(): string { return formatLocalDate(new Date()); }
export function isFutureDate(dateStr: string): boolean { return dateStr > getLocalToday(); }
export function clampToToday(dateStr: string): string { return isFutureDate(dateStr) ? getLocalToday() : dateStr; }
export function shiftDate(dateStr: string, deltaDays: number): string {
  const [year, month, day] = dateStr.split('-').map(Number);
  return formatLocalDate(new Date(year, month - 1, day + deltaDays));
}
export function formatDisplayDate(dateStr: string): string {
  const [year, month, day] = dateStr.split('-').map(Number);
  return new Date(year, month - 1, day).toLocaleDateString();
}
