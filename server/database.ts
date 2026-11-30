import dotenv = require('dotenv');
import pg = require('pg');

dotenv.config();

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error('DATABASE_URL must be set to connect to PostgreSQL.');
}

const db = new pg.Pool({ connectionString });

db.on('error', (error) => {
  console.error('Unexpected PostgreSQL pool error.', error);
});

async function initializeDatabase(): Promise<void> {
  await db.query(`
    CREATE TABLE IF NOT EXISTS items (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      first_name TEXT NOT NULL,
      last_name TEXT NOT NULL,
      mobile_number TEXT NOT NULL UNIQUE,
      date_of_birth TEXT NOT NULL,
      amount_paise BIGINT,
      payment_status TEXT NOT NULL DEFAULT 'not_required',
      password_hash TEXT NOT NULL,
      profile_picture BYTEA,
      profile_picture_type TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);

  await db.query(`
    ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash TEXT NOT NULL DEFAULT '';
    ALTER TABLE users ADD COLUMN IF NOT EXISTS profile_picture BYTEA;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS profile_picture_type TEXT;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS amount_paise BIGINT;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS payment_status TEXT NOT NULL DEFAULT 'not_required';

    CREATE TABLE IF NOT EXISTS auth_sessions (
      token_hash TEXT PRIMARY KEY,
      role TEXT NOT NULL CHECK (role IN ('admin', 'user')),
      user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
      expires_at TIMESTAMPTZ NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CHECK ((role = 'admin' AND user_id IS NULL) OR (role = 'user' AND user_id IS NOT NULL))
    );
  `);
}

export = { db, initializeDatabase };
