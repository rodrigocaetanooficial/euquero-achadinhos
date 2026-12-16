import { createClient } from '@libsql/client';
import { execSync } from 'child_process';
import dotenv from 'dotenv';
dotenv.config();

const url = process.env.DATABASE_URL;
const authToken = process.env.TURSO_AUTH_TOKEN;

if (!url || !authToken) {
  console.error("Missing TURSO env vars");
  process.exit(1);
}

const client = createClient({ url, authToken });

async function run() {
  try {
    const tablesRes = await client.execute("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'");
    for (const row of tablesRes.rows) {
      const tableName = row.name;
      console.log(`Dropping table ${tableName}...`);
      await client.execute(`DROP TABLE "${tableName}"`);
    }

    const sql = execSync('npx prisma migrate diff --from-empty --to-schema-datamodel prisma/schema.prisma --script', { encoding: 'utf-8' });
    const statements = sql.split(';').map(s => s.trim()).filter(s => s.length > 0);
    
    for (const stmt of statements) {
      console.log(`Executing: ${stmt.slice(0, 50).replace(/\n/g, ' ')}...`);
      await client.execute(stmt);
    }
    console.log("Migration applied successfully!");
  } catch (e) {
    console.error("Migration failed:", e);
  }
}

run();
