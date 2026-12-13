import express from 'express';
import mongoose from 'mongoose';
import { getDatabaseMode } from './db.ts';
import { errorHandler, HttpError } from './middleware/errorHandler.ts';
import { deliverablesRouter } from './routes/deliverables.ts';
import { invoicesRouter } from './routes/invoices.ts';
import { projectsRouter } from './routes/projects.ts';
import { summaryRouter } from './routes/summary.ts';

export function createApiApp(ensureDbReady?: () => Promise<void>) {
  const app = express();

  app.set('trust proxy', 1);
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', async (_req, res, next) => {
    try {
      if (ensureDbReady) {
        await ensureDbReady();
      }
      res.json({
        status: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
        databaseMode: getDatabaseMode(),
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      next(error);
    }
  });

  if (ensureDbReady) {
    app.use('/api', async (_req, _res, next) => {
      try {
        await ensureDbReady();
        next();
      } catch (error) {
        next(error);
      }
    });
  }

  app.use('/api/summary', summaryRouter);
  app.use('/api/projects', projectsRouter);
  app.use('/api/deliverables', deliverablesRouter);
  app.use('/api/invoices', invoicesRouter);

  app.use('/api', (_req, _res, next) => {
    next(new HttpError(404, 'API endpoint not found'));
  });

  app.use(errorHandler);

  return app;
}
