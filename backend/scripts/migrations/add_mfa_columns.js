import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '../../.env') });

const { default: pool } = await import('../../src/config/db.js');

async function addMfaColumns() {
  try {
    console.log('[MFA Setup] 🔧 Verificando columnas de seguridad en users...');
    await pool.query(`
      ALTER TABLE users
        ADD COLUMN IF NOT EXISTS mfa_secret VARCHAR(255),
        ADD COLUMN IF NOT EXISTS mfa_enabled BOOLEAN DEFAULT FALSE,
        ADD COLUMN IF NOT EXISTS backup_email VARCHAR(255);
    `);
    console.log('[MFA Setup] 🎉 Columnas mfa_secret, mfa_enabled y backup_email aseguradas.');
  } catch (error) {
    console.error('[MFA Setup] ❌ Error modificando la base de datos:', error.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

addMfaColumns();
