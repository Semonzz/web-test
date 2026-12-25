import request from 'supertest';
import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { createApp } from '../src/app.js';

describe('Repair', () => {
  let app;

  beforeEach(() => {
    app = createApp();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('POST /repairs', () => {
    it('create order (201)', async () => {
      const res = await request(app)
        .post('/repairs')
        .send({ customerId: 1, device: 'Laptop', problem: 'keyboard broken' });

      expect(res.status).toBe(201);
      expect(res.body.id).toBe(1);
      expect(res.body.status).toBe('in_progress');
      expect(res.body.cost).toBeNull();
    });

    it('empty device — 400', async () => {
      const res = await request(app)
        .post('/repairs')
        .send({ customerId: 1, device: '', problem: 'keyboard broken' });
      expect(res.status).toBe(400);
    });

    it('empty problem — 400', async () => {
      const res = await request(app)
        .post('/repairs')
        .send({ customerId: 1, device: 'Laptop', problem: '   ' });
      expect(res.status).toBe(400);
    });

    it('wrong client — 400', async () => {
      const res = await request(app)
        .post('/repairs')
        .send({ customerId: -5, device: 'Laptop', problem: 'keyboard broken' });
      expect(res.status).toBe(400);
    });
  });

  describe('GET /repairs/:id', () => {
    it('Return object (200)', async () => {
      const created = await request(app)
        .post('/repairs')
        .send({ customerId: 1, device: 'Phone', problem: 'Display' });

      const res = await request(app).get(`/repairs/${created.body.id}`);
      expect(res.status).toBe(200);
      expect(res.body.device).toBe('Phone');
    });

    it('Wrong ID — 404', async () => {
      const res = await request(app).get('/repairs/999');
      expect(res.status).toBe(404);
    });
  });

  describe('GET /repairs', () => {
    beforeEach(async () => {
      await request(app)
        .post('/repairs')
        .send({ customerId: 1, device: 'A', problem: 'P' });
      const r2 = await request(app)
        .post('/repairs')
        .send({ customerId: 1, device: 'B', problem: 'P' });
      await request(app)
        .patch(`/repairs/${r2.body.id}/complete`)
        .send({ cost: 100 });
    });

    it('All repairs - 200', async () => {
      const res = await request(app).get('/repairs');
      expect(res.status).toBe(200);
      expect(res.body.items).toHaveLength(2);
    });

    it('status filter - 200', async () => {
      const res = await request(app).get('/repairs?status=completed');
      expect(res.status).toBe(200);
      expect(res.body.items).toHaveLength(1);
      expect(res.body.items[0].device).toBe('B');
    });

    it('wrong filter — 400', async () => {
      const res = await request(app).get('/repairs?status=broken');
      expect(res.status).toBe(400);
    });
  });

  describe('PATCH /repairs/:id/complete', () => {
    let id;

    beforeEach(async () => {
      const res = await request(app)
        .post('/repairs')
        .send({ customerId: 1, device: 'Планшет', problem: 'Звук' });
      id = res.body.id;
    });

    it('Success end (200)', async () => {
      const res = await request(app)
        .patch(`/repairs/${id}/complete`)
        .send({ cost: 1500 });

      expect(res.status).toBe(200);
      expect(res.body.status).toBe('completed');
      expect(res.body.cost).toBe(1500);
      expect(typeof res.body.completedAt).toBe('number');
    });

    it('bad cost — 400', async () => {
      const res = await request(app)
        .patch(`/repairs/${id}/complete`)
        .send({ cost: -1 });
      expect(res.status).toBe(400);
    });

    it('wrong id — 404', async () => {
      const res = await request(app)
        .patch('/repairs/999/complete')
        .send({ cost: 100 });
      expect(res.status).toBe(404);
    });

    it('repeat complete — 409', async () => {
      await request(app)
        .patch(`/repairs/${id}/complete`)
        .send({ cost: 500 });
      const res = await request(app)
        .patch(`/repairs/${id}/complete`)
        .send({ cost: 600 });
      expect(res.status).toBe(409);
    });
  });

  describe('PATCH /repairs/:id/warranty-reopen', () => {
    const FOURTEEN_DAYS = 14 * 24 * 60 * 60 * 1000;
    let id;
    let baseTime;

    beforeEach(async () => {
      baseTime = 1700000000000;
      vi.spyOn(Date, 'now').mockReturnValue(baseTime);

      const created = await request(app)
        .post('/repairs')
        .send({ customerId: 1, device: 'Watches', problem: 'No sound' });
      id = created.body.id;

      await request(app)
        .patch(`/repairs/${id}/complete`)
        .send({ cost: 300 });
    });

    it('Success — 200', async () => {
      vi.spyOn(Date, 'now').mockReturnValue(baseTime + FOURTEEN_DAYS - 1000);
      const res = await request(app).patch(`/repairs/${id}/warranty-reopen`);
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('in_progress');
    });

    it('on border — 200', async () => {
      vi.spyOn(Date, 'now').mockReturnValue(baseTime + FOURTEEN_DAYS);
      const res = await request(app).patch(`/repairs/${id}/warranty-reopen`);
      expect(res.status).toBe(200);
    });

    it('1ms after — 409', async () => {
      vi.spyOn(Date, 'now').mockReturnValue(baseTime + FOURTEEN_DAYS + 1);
      const res = await request(app).patch(`/repairs/${id}/warranty-reopen`);
      expect(res.status).toBe(409);
    });

    it('not complited order — 409', async () => {
      const newOrder = await request(app)
        .post('/repairs')
        .send({ customerId: 1, device: 'X', problem: 'Y' });
      const res = await request(app)
        .patch(`/repairs/${newOrder.body.id}/warranty-reopen`);
      expect(res.status).toBe(409);
    });

    it('wrong id — 404', async () => {
      const res = await request(app).patch('/repairs/999/warranty-reopen');
      expect(res.status).toBe(404);
    });
  });
});