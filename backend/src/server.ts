import { createApp } from './app';
import { env } from './config/env';
import { checkDatabaseConnection, pool } from './config/db';

async function bootstrap() {
  const app = createApp();

  try {
    await checkDatabaseConnection();
    console.log('[DB] Conexión exitosa a PostgreSQL');
  } catch (err) {
    const detail =
      err instanceof AggregateError
        ? err.errors.map((e) => (e instanceof Error ? e.message : String(e))).join(' | ')
        : err instanceof Error
          ? err.message
          : String(err);
    console.warn(
      '[DB] Advertencia: no se pudo conectar a PostgreSQL al iniciar. Verifica que Docker esté corriendo:',
      detail
    );
  }

  const server = app.listen(env.PORT, () => {
    console.log(`[API] Backend Kasaychi escuchando en http://localhost:${env.PORT}`);
    console.log(`[API] Healthcheck: http://localhost:${env.PORT}/api/health`);
  });

  const shutdown = async () => {
    console.log('\n[API] Cerrando servidor...');
    server.close(async () => {
      await pool.end();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

bootstrap();
