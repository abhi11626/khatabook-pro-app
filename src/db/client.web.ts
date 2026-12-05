// KhataBook Pro targets Android. Expo Router still evaluates route modules on
// web during development, so provide a safe synchronous no-op adapter instead
// of exporting null and crashing every screen that performs a read on render.
export const db = {
  execSync: (_sql: string): void => undefined,
  runSync: (_sql: string, ..._params: unknown[]): void => undefined,
  getAllSync: <T>(_sql: string, ..._params: unknown[]): T[] => [],
  getFirstSync: <T>(_sql: string, ..._params: unknown[]): T | null => null,
  withTransactionSync: (callback: () => void): void => { callback(); },
};
