import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { Server } from 'node:http';
import { createApp } from '../src/app.ts';

describe('Identity & Config API (Functional Baseline)', () => {
  let server: Server;
  let baseUrl = '';

  before(async () => {
    const app = createApp(':memory:');
    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        if (addr && typeof addr === 'object') {
          baseUrl = `http://127.0.0.1:${addr.port}`;
        }
        resolve();
      });
    });
  });

  after(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  });

  it('GET /health returns status ok', async () => {
    const res = await fetch(`${baseUrl}/health`);
    assert.equal(res.status, 200);
    const body = (await res.json()) as { status: string };
    assert.equal(body.status, 'ok');
  });

  it('POST /auth/login issues a JWT for valid credentials', async () => {
    const res = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'admin@acme.local', password: 'admin-lab-password' }),
    });
    assert.equal(res.status, 200);
    const body = (await res.json()) as { token?: string };
    assert.ok(body.token && body.token.split('.').length === 3);
  });

  it('POST /auth/login rejects missing fields (400) and invalid credentials (401) with JSON error', async () => {
    const missing = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'admin@acme.local' }),
    });
    assert.equal(missing.status, 400);
    const missingBody = (await missing.json()) as { error?: string };
    assert.equal(typeof missingBody.error, 'string');

    const wrong = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'admin@acme.local', password: 'wrong' }),
    });
    assert.equal(wrong.status, 401);
    const wrongBody = (await wrong.json()) as { error?: string };
    assert.equal(typeof wrongBody.error, 'string');
  });

  it('GET /users handles omitted search, empty search, and filtered search', async () => {
    const allRes = await fetch(`${baseUrl}/users`);
    assert.equal(allRes.status, 200);
    const allUsers = (await allRes.json()) as Array<{ email: string }>;
    assert.ok(allUsers.length >= 2);

    const emptyRes = await fetch(`${baseUrl}/users?search=`);
    assert.equal(emptyRes.status, 200);
    const emptyUsers = (await emptyRes.json()) as Array<{ email: string }>;
    assert.equal(emptyUsers.length, allUsers.length);

    const filteredRes = await fetch(`${baseUrl}/users?search=analyst`);
    assert.equal(filteredRes.status, 200);
    const filtered = (await filteredRes.json()) as Array<{ email: string }>;
    assert.equal(filtered.length, 1);
    assert.equal(filtered[0].email, 'analyst@acme.local');
  });

  it('GET & PATCH /config/smtp rejects invalid inputs without mutating state, then updates valid settings', async () => {
    const badHost = await fetch(`${baseUrl}/config/smtp`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ host: '   ', port: 587 }),
    });
    assert.equal(badHost.status, 400);

    const badPort = await fetch(`${baseUrl}/config/smtp`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ host: 'smtp.evil.local', port: 99999 }),
    });
    assert.equal(badPort.status, 400);

    const unchangedRes = await fetch(`${baseUrl}/config/smtp`);
    const unchanged = (await unchangedRes.json()) as { host: string; port: number };
    assert.equal(unchanged.host, 'smtp.acme.local');
    assert.equal(unchanged.port, 2525);

    const patchRes = await fetch(`${baseUrl}/config/smtp`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ host: 'smtp.secure.local', port: 587 }),
    });
    assert.equal(patchRes.status, 200);

    const getRes = await fetch(`${baseUrl}/config/smtp`);
    assert.equal(getRes.status, 200);
    const smtp = (await getRes.json()) as { host: string; port: number };
    assert.equal(smtp.host, 'smtp.secure.local');
    assert.equal(smtp.port, 587);
  });

  it('Malformed JSON body returns 400 JSON error without stack trace, and unknown routes return 404', async () => {
    const badJson = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{"email": "broken',
    });
    assert.equal(badJson.status, 400);
    const badJsonBody = (await badJson.json()) as { error: string; stack?: string };
    assert.equal(badJsonBody.error, 'Invalid JSON payload');
    assert.equal(badJsonBody.stack, undefined);

    const res = await fetch(`${baseUrl}/does-not-exist`);
    assert.equal(res.status, 404);
    const body = (await res.json()) as { error: string; stack?: string };
    assert.equal(body.error, 'Not found');
    assert.equal(body.stack, undefined);
  });

  it('package.json pins packageManager pnpm@10.x and accurate Node engine floor', () => {
    const pkg = JSON.parse(
      readFileSync(new URL('../package.json', import.meta.url), 'utf8')
    ) as { packageManager?: string; engines?: { node?: string } };
    assert.match(pkg.packageManager ?? '', /^pnpm@10\./);
    assert.equal(pkg.engines?.node, '>=22.18.0');
  });
});
