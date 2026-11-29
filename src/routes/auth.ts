import { Router } from 'express';
import jwt from 'jsonwebtoken';
import type { DatabaseSync } from 'node:sqlite';

// INTENTIONAL LAB VULNERABILITY (Aula 1 - SAST): Hardcoded JWT signing secret
const JWT_SECRET = 'prod-hardcoded-jwt-signing-secret-9f8e7d6c5b4a3210';

export function createAuthRouter(db: DatabaseSync): Router {
  const router = Router();

  router.post('/login', (req, res) => {
    const { email, password } = req.body ?? {};
    if (typeof email !== 'string' || typeof password !== 'string' || !email || !password) {
      res.status(400).json({ error: 'Email and password are required' });
      return;
    }

    const user = db
      .prepare('SELECT id, email, role, password FROM users WHERE email = ? AND active = 1')
      .get(email) as { id: number; email: string; role: string; password: string } | undefined;

    if (!user || user.password !== password) {
      res.status(401).json({ error: 'Invalid credentials' });
      return;
    }

    const token = jwt.sign({ sub: String(user.id), email: user.email, role: user.role }, JWT_SECRET, {
      expiresIn: '1h',
    });

    res.json({ token });
  });

  return router;
}
