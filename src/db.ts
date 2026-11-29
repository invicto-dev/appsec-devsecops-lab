import { DatabaseSync } from 'node:sqlite';

export function initDb(filename = ':memory:'): DatabaseSync {
  const db = new DatabaseSync(filename);

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      password TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'viewer',
      active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS smtp_config (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      host TEXT NOT NULL,
      port INTEGER NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);

  const countRow = db.prepare('SELECT COUNT(*) as total FROM users').get() as { total: number };
  if (countRow.total === 0) {
    const insertUser = db.prepare(
      'INSERT INTO users (email, name, password, role, active) VALUES (?, ?, ?, ?, ?)'
    );
    insertUser.run('admin@acme.local', 'Admin Operator', 'admin-lab-password', 'admin', 1);
    insertUser.run('analyst@acme.local', 'Security Analyst', 'analyst-lab-password', 'viewer', 1);

    db.prepare('INSERT INTO smtp_config (id, host, port, updated_at) VALUES (1, ?, ?, ?)').run(
      'smtp.acme.local',
      2525,
      new Date().toISOString()
    );
  }

  return db;
}
