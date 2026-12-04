import app from './app.js';
import { getDbEngineState, query } from './config/db.js';
import dotenv from 'dotenv';

dotenv.config();

const PORT = process.env.PORT || 3000;

const startServer = async () => {
  try {
    const dbResult = await query('SELECT NOW() AS server_time');
    console.log(`[Dewatering] Base de datos: ${getDbEngineState()}. Hora: ${dbResult.rows[0].server_time}`);
  } catch (error) {
    console.error('[Dewatering] ⚠️ Advertencia: No se pudo conectar a PostgreSQL al inicio.');
    console.error('[Dewatering] 💡 Detalle del error:', error.message);
    console.error('[Dewatering] ⚠️ La API informará que PostgreSQL no está disponible hasta recuperar la conexión.');
  }

  // Iniciar la API siempre, incluso si la base de datos falla por red de la universidad
  return app.listen(PORT, '0.0.0.0', () => {
    console.log(`[Dewatering] 🚀 API iniciada en puerto ${PORT}`);
    console.log(`[Dewatering] 🛡️  Entorno: ${process.env.NODE_ENV || 'development'}`);
    console.log(`[Dewatering] 📋 Health: http://localhost:${PORT}/api/health`);
  });
};

export const server = await startServer();
