import { resolve } from 'node:path'
import process from 'node:process'
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import { Pool } from 'pg'
import * as schema from './schema'

export type Database = NodePgDatabase<typeof schema>

let pool: Pool | null = null
let db: Database | null = null

export function getDatabaseUrl(): string | undefined {
  const value = process.env.DATABASE_URL?.trim()
  return value ? value : undefined
}

export function getDb(): Database {
  if (db) return db
  const connectionString = getDatabaseUrl()
  if (!connectionString) {
    throw new Error('DATABASE_URL is not set')
  }
  pool = new Pool({ connectionString })
  db = drizzle(pool, { schema })
  return db
}

export async function runMigrations(
  migrationsFolder = resolve(process.cwd(), 'drizzle'),
): Promise<void> {
  await migrate(getDb(), { migrationsFolder })
}

export async function closeDb(): Promise<void> {
  const current = pool
  pool = null
  db = null
  if (current) {
    await current.end()
  }
}
