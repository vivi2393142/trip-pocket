import { createClient, type Client } from '@libsql/client/web';

let cachedClient: Client | null = null;
let schemaInitialized = false;

export function getDb(): Client {
  if (!cachedClient) {
    const url = process.env.TURSO_DATABASE_URL!;
    const authToken = process.env.TURSO_AUTH_TOKEN!;
    cachedClient = createClient({ url, authToken });
  }
  return cachedClient;
}

export async function ensureSchema(db: Client): Promise<void> {
  if (schemaInitialized) return;

  await db.batch(
    [
      `CREATE TABLE IF NOT EXISTS trips (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        dates_label TEXT NOT NULL DEFAULT '',
        share_token TEXT UNIQUE,
        archived INTEGER NOT NULL DEFAULT 0,
        sort_order INTEGER NOT NULL DEFAULT 0,
        updated_at TEXT NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS sections (
        id TEXT PRIMARY KEY,
        trip_id TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
        key TEXT NOT NULL,
        type TEXT NOT NULL,
        title TEXT NOT NULL,
        hidden_on_share INTEGER NOT NULL DEFAULT 0,
        sort_order INTEGER NOT NULL DEFAULT 0,
        UNIQUE (trip_id, key)
      )`,
      `CREATE TABLE IF NOT EXISTS checklist_items (
        id TEXT PRIMARY KEY,
        trip_id TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
        section_key TEXT NOT NULL,
        parent_id TEXT,
        depth INTEGER NOT NULL DEFAULT 0,
        text TEXT NOT NULL,
        link_url TEXT,
        done INTEGER NOT NULL DEFAULT 0,
        highlight TEXT NOT NULL DEFAULT 'none',
        sort_order INTEGER NOT NULL DEFAULT 0
      )`,
      `CREATE TABLE IF NOT EXISTS days (
        id TEXT PRIMARY KEY,
        trip_id TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
        label TEXT NOT NULL,
        title TEXT NOT NULL DEFAULT '',
        sort_order INTEGER NOT NULL DEFAULT 0
      )`,
      `CREATE TABLE IF NOT EXISTS entries (
        id TEXT PRIMARY KEY,
        day_id TEXT NOT NULL REFERENCES days(id) ON DELETE CASCADE,
        start_time TEXT NOT NULL DEFAULT '',
        end_time TEXT NOT NULL DEFAULT '',
        kind TEXT NOT NULL DEFAULT 'activity',
        text TEXT NOT NULL,
        note_text TEXT NOT NULL DEFAULT '',
        place_name TEXT NOT NULL DEFAULT '',
        place_url TEXT NOT NULL DEFAULT '',
        place_thumb TEXT,
        highlight TEXT NOT NULL DEFAULT 'none',
        sort_order INTEGER NOT NULL DEFAULT 0
      )`,
      `CREATE TABLE IF NOT EXISTS notes (
        id TEXT PRIMARY KEY,
        trip_id TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
        section_key TEXT NOT NULL DEFAULT 'notes',
        text TEXT NOT NULL,
        highlight TEXT NOT NULL DEFAULT 'none',
        sort_order INTEGER NOT NULL DEFAULT 0
      )`,
      `CREATE TABLE IF NOT EXISTS packing_groups (
        id TEXT PRIMARY KEY,
        trip_id TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        sort_order INTEGER NOT NULL DEFAULT 0
      )`,
      `CREATE TABLE IF NOT EXISTS packing_items (
        id TEXT PRIMARY KEY,
        group_id TEXT NOT NULL REFERENCES packing_groups(id) ON DELETE CASCADE,
        parent_id TEXT,
        depth INTEGER NOT NULL DEFAULT 0,
        text TEXT NOT NULL,
        done INTEGER NOT NULL DEFAULT 0,
        highlight TEXT NOT NULL DEFAULT 'none',
        sort_order INTEGER NOT NULL DEFAULT 0
      )`,
      `CREATE TABLE IF NOT EXISTS trip_comments (
        id TEXT PRIMARY KEY,
        trip_id TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
        target_type TEXT NOT NULL,
        target_id TEXT NOT NULL,
        author TEXT NOT NULL,
        text TEXT NOT NULL,
        created_at TEXT NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS trip_versions (
        id TEXT PRIMARY KEY,
        trip_id TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
        source TEXT NOT NULL DEFAULT 'manual',
        summary TEXT NOT NULL DEFAULT '',
        snapshot_json TEXT NOT NULL,
        created_at TEXT NOT NULL
      )`,
      `CREATE INDEX IF NOT EXISTS idx_trip_versions_trip_created ON trip_versions(trip_id, created_at DESC)`,
    ],
    'write',
  );

  schemaInitialized = true;
}
