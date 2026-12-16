import { PGlite } from "@electric-sql/pglite";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { readFileSync } from "node:fs";

/**
 * Database tests for the Supabase SQL, run in PGlite (Postgres compiled to WebAssembly): `npm run test:db`.
 * A Postgres with the bits of Supabase our SQL relies on: auth.uid(), roles, storage, extensions schema. */
export async function makeDb(sqlFiles) {
  const db = new PGlite({ extensions: { pg_trgm, pgcrypto } });
  await db.exec(`
    create role anon nologin; create role authenticated nologin;
    create schema auth; create schema extensions; create schema storage;
    create table auth.users (id uuid primary key, email text);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth to anon, authenticated; grant execute on function auth.uid() to anon, authenticated;
    create table storage.buckets (id text primary key, name text, public boolean);
    create table storage.objects (id uuid default gen_random_uuid(), bucket_id text, name text);
    create function storage.foldername(name text) returns text[] language sql immutable as $$ select string_to_array(name, '/') $$;
    grant usage on schema public, extensions to anon, authenticated;
    alter default privileges in schema public grant all on tables to anon, authenticated;
    alter default privileges in schema public grant all on sequences to anon, authenticated;
  `);
  /** Runs a .sql file (or a SQL string) as the database owner, with a readable error. */
  db.applyFile = async (f) => {
    const sql = typeof f === "string" && f.endsWith(".sql") ? readFileSync(f, "utf8") : f;
    try {
      await db.exec(sql);
    } catch (e) {
      const pos = Number(e.position) || 0;
      throw new Error(`${String(f).slice(-60)}: ${e.message}${pos ? `\n  near: ${sql.slice(Math.max(0, pos - 120), pos + 60).replace(/\n/g, " ")}` : ""}${e.where ? `\n  where: ${e.where}` : ""}`);
    }
  };
  for (const f of sqlFiles) await db.applyFile(f);
  return db;
}

let q = Promise.resolve();
/** Runs SQL as a user (uuid), as a visitor (null), or as the database owner ("admin"). */
export function as(db, uid, sql, params = []) {
  const run = async () => {
    if (uid === "admin") return (await db.query(sql, params)).rows;
    await db.exec("begin");
    try {
      await db.query(`select set_config('role', $1, true), set_config('request.jwt.claim.sub', $2, true)`, [uid ? "authenticated" : "anon", uid ?? ""]);
      const r = await db.query(sql, params);
      await db.exec("commit");
      return r.rows;
    } catch (e) {
      await db.exec("rollback");
      throw e;
    }
  };
  const p = q.then(run, run);
  q = p.catch(() => {});
  return p;
}
