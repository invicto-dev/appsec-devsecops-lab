import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import { initDb } from './db.ts';
import { createAuthRouter } from './routes/auth.ts';
import { createUsersRouter } from './routes/users.ts';
import { createConfigRouter } from './routes/config.ts';

export function createApp(dbPath = ':memory:'): express.Express {
  const db = initDb(dbPath);
  const app = express();

  app.disable('x-powered-by');
  app.use(express.json());

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.use('/auth', createAuthRouter(db));
  app.use('/users', createUsersRouter(db));
  app.use('/config', createConfigRouter(db));

  app.use((_req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof SyntaxError && 'body' in err) {
      res.status(400).json({ error: 'Invalid JSON payload' });
      return;
    }
    res.status(500).json({ error: 'Internal server error' });
  });

  return app;
}
