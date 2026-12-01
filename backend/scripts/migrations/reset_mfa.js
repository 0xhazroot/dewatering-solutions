import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '../../.env') });

const { default: pool } = await import('../../src/config/db.js');

async function resetMfa() {
  try {
    console.log('🔄 Reseteando estado MFA de todos los usuarios...');
    await pool.query(`UPDATE users SET mfa_enabled = false, mfa_secret = null;`);
    console.log('✅ MFA restablecido para todos los usuarios.');
  } catch (error) {
    console.error('❌ Error reseteando MFA:', error.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

resetMfa();
