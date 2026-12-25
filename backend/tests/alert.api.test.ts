// backend/tests/alert.api.test.ts
import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';
import { createApp } from '../src/app.js';
import { createInMemoryDatabase } from '../src/db/client.js';
import { AlertRepository } from '../src/repositories/alert.repository.js';
import { ALERT_MAX_AGE_MS } from '../src/services/alert.service.js';

const ADMIN_TOKEN = 'test-secret-token';

let app: Express;
let unconfiguredApp: Express;
let db: ReturnType<typeof createInMemoryDatabase>;

beforeEach(() => {
  db = createInMemoryDatabase();
  app = createApp(db, undefined, undefined, ADMIN_TOKEN);
  unconfiguredApp = createApp(createInMemoryDatabase());
});

describe('Gunpla alerts API', () => {
  it('returns null from GET /api/alerts/latest when no alerts exist', async () => {
    const res = await request(app).get('/api/alerts/latest');
    expect(res.status).toBe(200);
    expect(res.body.code).toBe(0);
    expect(res.body.data).toBeNull();
  });

  it('fails closed with 503 on protected routes when ADMIN_TOKEN is not configured', async () => {
    const postRes = await request(unconfiguredApp)
      .post('/api/alerts')
      .set('X-Admin-Token', 'anything')
      .send({ title: 'Test', message: 'Body', severity: 'info' });
    expect(postRes.status).toBe(503);

    const listRes = await request(unconfiguredApp)
      .get('/api/alerts')
      .set('X-Admin-Token', 'anything');
    expect(listRes.status).toBe(503);
  });

  it('rejects missing or invalid admin tokens with 401', async () => {
    const missingRes = await request(app)
      .post('/api/alerts')
      .send({ title: 'Test', message: 'Body', severity: 'info' });
    expect(missingRes.status).toBe(401);

    const badRes = await request(app)
      .post('/api/alerts')
      .set('X-Admin-Token', 'wrong-token')
      .send({ title: 'Test', message: 'Body', severity: 'info' });
    expect(badRes.status).toBe(401);
  });

  it('validates alert payloads and rejects empty fields with 400', async () => {
    const res = await request(app)
      .post('/api/alerts')
      .set('X-Admin-Token', ADMIN_TOKEN)
      .send({ title: '   ', message: 'Hello', severity: 'info' });
    expect(res.status).toBe(400);
  });

  it('creates alerts, exposes the latest active one publicly, and soft-deletes', async () => {
    const first = await request(app)
      .post('/api/alerts')
      .set('X-Admin-Token', ADMIN_TOKEN)
      .send({ title: 'First', message: 'First alert', severity: 'info' });
    expect(first.status).toBe(201);

    const second = await request(app)
      .post('/api/alerts')
      .set('X-Admin-Token', ADMIN_TOKEN)
      .send({ title: 'Second', message: 'Urgent restock', severity: 'urgent' });
    expect(second.status).toBe(201);
    const secondId = second.body.data.id as number;

    const latest = await request(app).get('/api/alerts/latest');
    expect(latest.status).toBe(200);
    expect(latest.body.data).toMatchObject({
      id: secondId,
      title: 'Second',
      message: 'Urgent restock',
      severity: 'urgent',
      isActive: true,
    });

    const delRes = await request(app)
      .delete(`/api/alerts/${secondId}`)
      .set('X-Admin-Token', ADMIN_TOKEN);
    expect(delRes.status).toBe(200);
    expect(delRes.body.data).toEqual({ id: secondId, deleted: true });

    const fallback = await request(app).get('/api/alerts/latest');
    expect(fallback.status).toBe(200);
    expect(fallback.body.data).toMatchObject({ title: 'First', isActive: true });

    const missing = await request(app)
      .delete(`/api/alerts/${secondId}`)
      .set('X-Admin-Token', ADMIN_TOKEN);
    expect(missing.status).toBe(404);
  });

  it('hides alerts older than 2 hours from GET /api/alerts/latest', async () => {
    const repo = new AlertRepository(db);
    const expiredIso = new Date(Date.now() - ALERT_MAX_AGE_MS - 60_000).toISOString();
    repo.create('Expired', 'Too old to show', 'info', expiredIso);

    const expiredRes = await request(app).get('/api/alerts/latest');
    expect(expiredRes.status).toBe(200);
    expect(expiredRes.body.data).toBeNull();

    const freshIso = new Date(Date.now() - 30 * 60_000).toISOString();
    repo.create('Fresh', 'Still within 2 hours', 'warning', freshIso);

    const freshRes = await request(app).get('/api/alerts/latest');
    expect(freshRes.status).toBe(200);
    expect(freshRes.body.data).toMatchObject({ title: 'Fresh', severity: 'warning' });
  });
});
