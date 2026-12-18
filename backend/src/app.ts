import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env';
import { checkDatabaseConnection } from './config/db';
import { PRODUCTS_UPLOAD_DIR } from './config/upload';
import { errorHandler, notFoundHandler } from './middlewares/error.middleware';
import authRoutes from './routes/auth.routes';
import catalogRoutes from './routes/catalog.routes';
import ordersRoutes from './routes/orders.routes';
import adminRoutes from './routes/admin.routes';

export function createApp() {
  const app = express();

  app.use(
    helmet({
      // Permite que el frontend en otro origen (ej. localhost:4321 / kasaychi.org) cargue imágenes de /uploads/products
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  app.use(
    cors({
      origin: (origin, callback) => {
        // Permite peticiones sin Origin (curl, Postman, healthchecks) o desde orígenes autorizados
        if (!origin || env.CORS_ORIGINS.includes(origin)) {
          return callback(null, true);
        }
        return callback(new Error(`Origen CORS no permitido: ${origin}`));
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true }));

  // Solo las fotos de productos son públicas.
  // Los comprobantes bancarios (uploads/receipts) NO se exponen aquí: se sirven protegidos con JWT.
  app.use('/uploads/products', express.static(PRODUCTS_UPLOAD_DIR));

  // Healthcheck
  app.get('/api/health', async (_req, res) => {
    try {
      const dbOk = await checkDatabaseConnection();
      res.json({
        ok: true,
        service: 'kasaychi-backend',
        database: dbOk ? 'connected' : 'disconnected',
        timestamp: new Date().toISOString(),
      });
    } catch {
      res.status(503).json({
        ok: false,
        service: 'kasaychi-backend',
        database: 'error',
        timestamp: new Date().toISOString(),
      });
    }
  });

  // Rutas de la API REST
  app.use('/api/auth', authRoutes);
  app.use('/api', catalogRoutes);
  app.use('/api/orders', ordersRoutes);
  app.use('/api/admin', adminRoutes);

  // Manejo de 404 y errores globales
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
