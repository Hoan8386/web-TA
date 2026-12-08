import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import mysql from 'mysql2/promise';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const websiteRoot = path.resolve(__dirname, '..');

const envCandidates = [
  path.join(websiteRoot, 'apps', 'api', '.env'),
  path.join(websiteRoot, '.env'),
];

for (const candidate of envCandidates) {
  if (fs.existsSync(candidate)) {
    dotenv.config({ path: candidate });
    break;
  }
}

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  console.error(
    '[db:init] Missing DATABASE_URL. Copy .env.example to .env and apps/api/.env first.',
  );
  process.exit(1);
}

let parsed;
try {
  parsed = new URL(databaseUrl);
} catch (error) {
  console.error('[db:init] Invalid DATABASE_URL:', error.message);
  process.exit(1);
}

const dbName = parsed.pathname.replace(/^\//, '').trim();
if (!dbName || !/^[a-zA-Z0-9_]+$/.test(dbName)) {
  console.error(
    `[db:init] Invalid database name "${dbName}" in DATABASE_URL (only alphanumeric and underscore allowed).`,
  );
  process.exit(1);
}

const connectionConfig = {
  host: parsed.hostname || 'localhost',
  port: parsed.port ? Number(parsed.port) : 3306,
  user: decodeURIComponent(parsed.username || 'root'),
  password: decodeURIComponent(parsed.password || ''),
};

async function main() {
  let connection;
  try {
    connection = await mysql.createConnection(connectionConfig);
    await connection.query(
      `CREATE DATABASE IF NOT EXISTS \`${dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`,
    );
    console.log(
      `[db:init] Database "${dbName}" is ready (utf8mb4_unicode_ci) on ${connectionConfig.host}:${connectionConfig.port}.`,
    );
  } catch (error) {
    console.error('[db:init] Failed to initialize MySQL database:', error.message);
    process.exitCode = 1;
  } finally {
    if (connection) {
      await connection.end();
    }
  }
}

main();
