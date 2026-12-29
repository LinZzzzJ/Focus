import { Pool } from "pg";

let pool: Pool | null = null;

export function getPool() {
  if (!process.env.DATABASE_URL) return null;
  if (!pool) {
    pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl:
        process.env.DATABASE_SSL === "true"
          ? { rejectUnauthorized: true }
          : undefined,
      max: 5,
      connectionTimeoutMillis: 5000,
      statement_timeout: 15000,
    });
  }
  return pool;
}

let schemaReady: Promise<void> | null = null;

export async function ensureSchema() {
  const db = getPool();
  if (!db) return;
  if (!schemaReady) {
    schemaReady = db
      .query(
        `
      CREATE TABLE IF NOT EXISTS weekly_runs (
        week_start date PRIMARY KEY,
        status text NOT NULL,
        started_at timestamptz NOT NULL DEFAULT now(),
        published_at timestamptz,
        error text
      );
      CREATE TABLE IF NOT EXISTS projects (
        id text NOT NULL,
        week_start date NOT NULL,
        owner text NOT NULL,
        name text NOT NULL,
        description text NOT NULL DEFAULT '',
        language text NOT NULL DEFAULT 'Unknown',
        domain text NOT NULL DEFAULT 'other',
        total_stars integer NOT NULL DEFAULT 0,
        weekly_stars integer NOT NULL DEFAULT 0,
        url text NOT NULL,
        topics jsonb NOT NULL DEFAULT '[]'::jsonb,
        PRIMARY KEY (id, week_start)
      );
      CREATE TABLE IF NOT EXISTS briefings (
        id text NOT NULL,
        week_start date NOT NULL,
        title text NOT NULL,
        summary text NOT NULL,
        topic text NOT NULL,
        source text NOT NULL,
        source_url text NOT NULL,
        image_url text,
        published_at timestamptz,
        PRIMARY KEY (id, week_start)
      );
      ALTER TABLE briefings ADD COLUMN IF NOT EXISTS image_url text;
      CREATE INDEX IF NOT EXISTS projects_week_domain_idx ON projects (week_start, domain);
      CREATE INDEX IF NOT EXISTS briefings_week_topic_idx ON briefings (week_start, topic);
    `,
      )
      .then(() => undefined)
      .catch((error) => {
        schemaReady = null;
        throw error;
      });
  }
  await schemaReady;
}
