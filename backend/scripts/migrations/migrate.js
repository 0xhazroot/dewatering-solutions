import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '../../.env') });

const { default: pool } = await import('../../src/config/db.js');

async function runMigration() {
  try {
    console.log('[Dewatering] ⏳ Leyendo esquema SQL...');
    const dockerSqlPath = '/database/database.sql';
    const localSqlPath = path.join(__dirname, '../../../database/database.sql');
    const sqlFilePath = fs.existsSync(dockerSqlPath) ? dockerSqlPath : localSqlPath;
    const sql = fs.readFileSync(sqlFilePath, 'utf8');

    console.log('[Dewatering] 🚀 Ejecutando esquema en PostgreSQL...');
    await pool.query(sql);

    console.log('[Dewatering] ✅ ¡Esquema relacional y vectorial aplicado exitosamente!');
  } catch (error) {
    console.error('[Dewatering] ❌ Error al ejecutar el SQL:', error.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

runMigration();
