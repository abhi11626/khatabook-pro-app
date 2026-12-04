import * as SQLite from 'expo-sqlite';
import { initializeSchema } from './schema';

export const db = SQLite.openDatabaseSync('khatabook-pro.db');
db.execSync('PRAGMA journal_mode = WAL;');
initializeSchema(db);
