// Shared Postgres connection (Neon, connected from Vercel > Storage).
import { neon } from "@neondatabase/serverless";

let sql, ready;
export function db() {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!url) throw new Error("Falta DATABASE_URL: conecta una base de datos Neon en Vercel > Storage.");
  sql = sql || neon(url);
  return sql;
}

// Creates the table the first time; cheap no-op afterwards.
export async function ensureSchema() {
  if (ready) return;
  const q = db();
  await q`create table if not exists events (
    id bigserial primary key,
    ts timestamptz not null default now(),
    type text not null,
    aid text not null,
    day int, chart int, lang text,
    practice boolean not null default false,
    mobile boolean,
    country text,
    props jsonb not null default '{}'
  )`;
  await q`create index if not exists events_ts on events (ts)`;
  await q`create index if not exists events_type_ts on events (type, ts)`;
  ready = true;
}
