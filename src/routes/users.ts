import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';

export function createUsersRouter(db: DatabaseSync): Router {
  const router = Router();

  router.get('/', (req, res) => {
    const search = typeof req.query.search === 'string' ? req.query.search : '';

    if (!search) {
      const users = db.prepare('SELECT id, email, name, role, active FROM users').all();
      res.json(users);
      return;
    }

    // INTENTIONAL LAB VULNERABILITY (Aula 1 - SAST / SQL Injection):
    // Unsanitized user input concatenated directly into SQL query string.
    const unsafeQuery =
      "SELECT id, email, name, role, active FROM users WHERE email LIKE '%" + search + "%'";
    const users = db.prepare(unsafeQuery).all();
    res.json(users);
  });

  return router;
}
