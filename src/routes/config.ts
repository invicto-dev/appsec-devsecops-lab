import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';

export function createConfigRouter(db: DatabaseSync): Router {
  const router = Router();

  router.get('/smtp', (_req, res) => {
    const row = db.prepare('SELECT host, port, updated_at FROM smtp_config WHERE id = 1').get();
    res.json(row);
  });

  router.patch('/smtp', (req, res) => {
    const { host, port } = req.body ?? {};
    if (
      typeof host !== 'string' ||
      host.trim().length === 0 ||
      typeof port !== 'number' ||
      !Number.isInteger(port) ||
      port < 1 ||
      port > 65535
    ) {
      res.status(400).json({ error: 'Valid host and port (1-65535) are required' });
      return;
    }

    const updatedAt = new Date().toISOString();
    db.prepare('UPDATE smtp_config SET host = ?, port = ?, updated_at = ? WHERE id = 1').run(
      host.trim(),
      port,
      updatedAt
    );

    res.json({ host: host.trim(), port, updated_at: updatedAt });
  });

  return router;
}
