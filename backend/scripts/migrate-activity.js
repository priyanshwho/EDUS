require('dotenv').config();
const { readFile } = require('node:fs/promises');
const path = require('node:path');
const postgres = require('postgres');

async function migrate() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is required');
  const sql = postgres(url, { max: 1, ssl: url.includes('neon.tech') ? 'require' : false });
  try {
    const ddl = await readFile(path.join(__dirname, '../drizzle/0006_profile_activity.sql'), 'utf8');
    await sql.begin(tx => tx.unsafe(ddl));
  } finally {
    await sql.end();
  }
}

migrate().catch(error => {
  console.error('Profile activity migration failed:', error.message);
  process.exitCode = 1;
});
