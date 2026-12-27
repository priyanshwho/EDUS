const fs = require('node:fs/promises');
const path = require('node:path');

async function migratePasswordReset(sql) {
  const migration = await fs.readFile(path.join(__dirname, '../drizzle/0005_password_reset.sql'), 'utf8');
  await sql.begin(tx => tx.unsafe(migration));
}

if (require.main === module) {
  require('dotenv').config();
  const { sql } = require('../src/db/client');
  migratePasswordReset(sql)
    .then(() => console.log('Password reset schema is ready.'))
    .catch(error => {
      console.error('Password reset migration failed:', error.message);
      process.exitCode = 1;
    })
    .finally(() => sql.end());
}

module.exports = { migratePasswordReset };
