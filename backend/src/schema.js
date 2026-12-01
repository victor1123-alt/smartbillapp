const fs = require('fs');
const path = require('path');

const schemaPath = path.resolve(__dirname, '../schema.sql');
const statements = fs.readFileSync(schemaPath, 'utf8')
  .split(';')
  .map((statement) => statement.trim())
  .filter(Boolean);

async function initializeSchema(pool) {
  for (const statement of statements) {
    await pool.query(statement);
  }
}

module.exports = { initializeSchema };