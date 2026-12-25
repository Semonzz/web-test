import express from 'express';

export function createApp() {
  const app = express();
  app.use(express.json());

  const repairs = [];
  let nextId = 1;

  app.post('/repairs', (req, res) => {
    const { customerId, device, problem } = req.body || {};

    if (!Number.isInteger(customerId) || customerId <= 0) {
      return res.status(400).json({ error: { code: 'INVALID_INPUT' } });
    }
    if (typeof device !== 'string' || device.trim() === '') {
      return res.status(400).json({ error: { code: 'INVALID_INPUT' } });
    }
    if (typeof problem !== 'string' || problem.trim() === '') {
      return res.status(400).json({ error: { code: 'INVALID_INPUT' } });
    }

    const repair = {
      id: nextId++,
      customerId,
      device: device.trim(),
      problem: problem.trim(),
      status: 'in_progress',
      cost: null,
      completedAt: null,
    };

    repairs.push(repair);
    return res.status(201).json(repair);
  });

  app.get('/repairs/:id', (req, res) => {
    const id = Number(req.params.id);
    const repair = repairs.find((r) => r.id === id);

    if (!repair || !Number.isInteger(id) || id <= 0) {
      return res.status(404).json({ error: { code: 'NOT_FOUND' } });
    }

    return res.status(200).json(repair);
  });

  app.get('/repairs', (req, res) => {
    const { status } = req.query;

    if (status !== undefined && status !== 'in_progress' && status !== 'completed') {
      return res.status(400).json({ error: { code: 'INVALID_INPUT' } });
    }

    let items = repairs;
    if (status) {
      items = repairs.filter((r) => r.status === status);
    }

    return res.status(200).json({ items });
  });

  app.patch('/repairs/:id/complete', (req, res) => {
    const id = Number(req.params.id);
    const repair = repairs.find((r) => r.id === id);

    if (!repair || !Number.isInteger(id) || id <= 0) {
      return res.status(404).json({ error: { code: 'NOT_FOUND' } });
    }

    if (repair.status !== 'in_progress') {
      return res.status(409).json({ error: { code: 'CONFLICT' } });
    }

    const { cost } = req.body || {};
    if (!Number.isInteger(cost) || cost < 0) {
      return res.status(400).json({ error: { code: 'INVALID_INPUT' } });
    }

    repair.status = 'completed';
    repair.cost = cost;
    repair.completedAt = Date.now();

    return res.status(200).json(repair);
  });

  app.patch('/repairs/:id/warranty-reopen', (req, res) => {
    const id = Number(req.params.id);
    const repair = repairs.find((r) => r.id === id);

    if (!repair || !Number.isInteger(id) || id <= 0) {
      return res.status(404).json({ error: { code: 'NOT_FOUND' } });
    }

    if (repair.status !== 'completed') {
      return res.status(409).json({ error: { code: 'CONFLICT' } });
    }

    const fourteenDays = 14 * 24 * 60 * 60 * 1000;
    if (Date.now() - repair.completedAt > fourteenDays) {
      return res.status(409).json({ error: { code: 'CONFLICT' } });
    }

    repair.status = 'in_progress';
    repair.cost = null;
    repair.completedAt = null;

    return res.status(200).json(repair);
  });

  return app;
}