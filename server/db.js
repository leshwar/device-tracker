import Database from 'better-sqlite3';
import { existsSync, mkdirSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const dataDir = join(__dirname, '..', 'data');

if (!existsSync(dataDir)) {
  mkdirSync(dataDir, { recursive: true });
}

const db = new Database(join(dataDir, 'devices.db'));

// Enable WAL mode for better performance
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// Create tables
db.exec(`
  CREATE TABLE IF NOT EXISTS devices (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    brand TEXT,
    model TEXT,
    category TEXT NOT NULL,
    purchase_date TEXT,
    purchase_price REAL,
    current_value REAL,
    condition TEXT DEFAULT 'Good',
    software_support_end TEXT,
    security_support_end TEXT,
    specs TEXT DEFAULT '{}',
    notes TEXT DEFAULT '',
    image_url TEXT DEFAULT '',
    status TEXT DEFAULT 'Active',
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS lenses (
    id TEXT PRIMARY KEY,
    device_id TEXT NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    brand TEXT,
    focal_length TEXT,
    aperture TEXT,
    mount_type TEXT,
    purchase_date TEXT,
    purchase_price REAL,
    current_value REAL,
    condition TEXT DEFAULT 'Good',
    notes TEXT DEFAULT '',
    created_at TEXT DEFAULT (datetime('now'))
  );
`);

// Migration: add security_support_end column if missing
try {
  db.prepare("SELECT security_support_end FROM devices LIMIT 1").get();
} catch {
  db.exec("ALTER TABLE devices ADD COLUMN security_support_end TEXT");
}

// Migration: add owner column if missing
try {
  db.prepare("SELECT owner FROM devices LIMIT 1").get();
} catch {
  db.exec("ALTER TABLE devices ADD COLUMN owner TEXT DEFAULT ''");
}

export default db;
