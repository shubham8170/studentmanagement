/**
 * init_db.js
 *
 * Usage:
 *   node init_db.js /path/to/schema.sql
 *
 * Loads your PostgreSQL schema into the database.
 */

require('dotenv').config();
const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');

const DB_CONFIG = {
  host: process.env.PGHOST || 'localhost',
  port: process.env.PGPORT ? Number(process.env.PGPORT) : 5432,
  database: process.env.PGDATABASE || 'enrollment_db',
  user: process.env.PGUSER || 'postgres',
  password: process.env.PGPASSWORD || 'postgres',
};

const pool = new Pool(DB_CONFIG);

async function initDB(schemaFilePath) {
  try {
    const absPath = path.resolve(schemaFilePath);
    const sql = fs.readFileSync(absPath, 'utf-8');

    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(sql);
      await client.query('COMMIT');
      console.log('Schema applied successfully!');
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      console.error('Error applying schema:', err.message);
    } finally {
      client.release();
    }
  } catch (err) {
    console.error('Failed to read schema file:', err.message);
  } finally {
    await pool.end();
  }
}

// Run from CLI
if (require.main === module) {
  const args = process.argv.slice(2);
  if (args.length !== 1) {
    console.error('Usage: node init_db.js /path/to/schema.sql');
    process.exit(1);
  }
  initDB(args[0]);
}

module.exports = initDB;
