import fs from 'node:fs';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const candidates = [
  path.resolve(process.cwd(), 'scripts/migrations'),
  path.resolve(here, '../scripts/migrations'),
  path.resolve(here, '../../scripts/migrations'),
];
const migrationDir = candidates.find((p) => fs.existsSync(p));

export function runMigrations(database: DatabaseSync, timestamp: () => string): void {
  database.exec(`CREATE TABLE IF NOT EXISTS schema_migrations (
    version TEXT PRIMARY KEY, applied_at TEXT NOT NULL
  )`);
  if (!migrationDir) throw new Error('找不到数据库迁移目录 backend/scripts/migrations');
  const files = fs.readdirSync(migrationDir).filter((f) => f.endsWith('.sql')).sort();
  for (const file of files) {
    const applied = database.prepare('SELECT version FROM schema_migrations WHERE version=?').get(file);
    if (applied) continue;
    const sql = fs.readFileSync(path.join(migrationDir, file), 'utf8');
    database.exec('BEGIN IMMEDIATE');
    try {
      database.exec(sql);
      database.prepare('INSERT INTO schema_migrations(version, applied_at) VALUES (?, ?)').run(file, timestamp());
      database.exec('COMMIT');
      console.log(`[migration] applied ${file}`);
    } catch (error) {
      database.exec('ROLLBACK');
      throw error;
    }
  }
}
