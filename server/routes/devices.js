import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import db from '../db.js';
import { lookupDevice } from '../services/deviceInfo.js';
import { searchDevicesOnline } from '../services/onlineSearch.js';

const router = Router();

// GET all devices (with optional category filter)
router.get('/', (req, res) => {
  const { category, status } = req.query;
  let query = 'SELECT * FROM devices';
  const conditions = [];
  const params = [];

  if (category && category !== 'all') {
    conditions.push('category = ?');
    params.push(category);
  }
  if (status) {
    conditions.push('status = ?');
    params.push(status);
  }
  if (conditions.length > 0) {
    query += ' WHERE ' + conditions.join(' AND ');
  }
  query += ' ORDER BY created_at DESC';

  const devices = db.prepare(query).all(...params);
  const parsed = devices.map((d) => ({
    ...d,
    specs: JSON.parse(d.specs || '{}'),
  }));
  res.json(parsed);
});

// GET device stats/summary
router.get('/stats', (req, res) => {
  const { category } = req.query;
  const where = category ? 'WHERE category = ?' : '';
  const params = category ? [category] : [];

  const total = db.prepare(`SELECT COUNT(*) as count FROM devices ${where}`).get(...params);
  const byCategory = db
    .prepare('SELECT category, COUNT(*) as count FROM devices GROUP BY category')
    .all();
  const byStatus = db
    .prepare(`SELECT status, COUNT(*) as count FROM devices ${where} GROUP BY status`)
    .all(...params);
  const totalPurchaseValue = db
    .prepare(`SELECT COALESCE(SUM(purchase_price), 0) as total FROM devices ${where}`)
    .get(...params);

  res.json({
    totalDevices: total.count,
    byCategory,
    byStatus,
    totalInvested: totalPurchaseValue.total,
  });
});

// GET distinct owners (must be before /:id)
router.get('/meta/owners', (_req, res) => {
  const rows = db.prepare("SELECT DISTINCT owner FROM devices WHERE owner IS NOT NULL AND owner != '' ORDER BY owner").all();
  res.json(rows.map(r => r.owner));
});

// GET single device with lenses
router.get('/:id', (req, res) => {
  const device = db.prepare('SELECT * FROM devices WHERE id = ?').get(req.params.id);
  if (!device) return res.status(404).json({ error: 'Device not found' });

  device.specs = JSON.parse(device.specs || '{}');

  let lenses = [];
  if (device.category === 'Cameras') {
    lenses = db.prepare('SELECT * FROM lenses WHERE device_id = ?').all(req.params.id);
  }

  res.json({ ...device, lenses });
});

// POST create device
router.post('/', (req, res) => {
  const {
    name, brand, model, category, purchase_date,
    purchase_price, condition, software_support_end,
    security_support_end, specs, notes, status, owner,
  } = req.body;

  if (!name || !category) {
    return res.status(400).json({ error: 'Name and category are required' });
  }

  const id = uuidv4();
  const stmt = db.prepare(`
    INSERT INTO devices (id, name, brand, model, category, purchase_date,
      purchase_price, condition, software_support_end,
      security_support_end, specs, notes, status, owner)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  stmt.run(
    id,
    name,
    brand || '',
    model || '',
    category,
    purchase_date || null,
    purchase_price || null,
    condition || 'Good',
    software_support_end || null,
    security_support_end || null,
    JSON.stringify(specs || {}),
    notes || '',
    status || 'Active',
    owner || ''
  );

  const device = db.prepare('SELECT * FROM devices WHERE id = ?').get(id);
  device.specs = JSON.parse(device.specs || '{}');
  res.status(201).json(device);
});

// PUT update device
router.put('/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM devices WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Device not found' });

  const {
    name, brand, model, category, purchase_date,
    purchase_price, condition, software_support_end,
    security_support_end, specs, notes, status, owner,
  } = req.body;

  const stmt = db.prepare(`
    UPDATE devices SET
      name = ?, brand = ?, model = ?, category = ?, purchase_date = ?,
      purchase_price = ?, condition = ?, software_support_end = ?,
      security_support_end = ?, specs = ?, notes = ?, status = ?, owner = ?, updated_at = datetime('now')
    WHERE id = ?
  `);

  stmt.run(
    name ?? existing.name,
    brand ?? existing.brand,
    model ?? existing.model,
    category ?? existing.category,
    purchase_date ?? existing.purchase_date,
    purchase_price ?? existing.purchase_price,
    condition ?? existing.condition,
    software_support_end ?? existing.software_support_end,
    security_support_end ?? existing.security_support_end,
    JSON.stringify(specs ?? JSON.parse(existing.specs || '{}')),
    notes ?? existing.notes,
    status ?? existing.status,
    owner ?? existing.owner ?? '',
    req.params.id
  );

  const device = db.prepare('SELECT * FROM devices WHERE id = ?').get(req.params.id);
  device.specs = JSON.parse(device.specs || '{}');
  res.json(device);
});

// DELETE device
router.delete('/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM devices WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Device not found' });

  db.prepare('DELETE FROM devices WHERE id = ?').run(req.params.id);
  res.json({ message: 'Device deleted' });
});

// POST lookup device info
router.post('/lookup', async (req, res) => {
  const { query, category, offline } = req.body;
  if (!query) return res.status(400).json({ error: 'Query is required' });

  try {
    if (offline) {
      const result = lookupDevice(query, category);
      return res.json(result);
    }
    const result = await searchDevicesOnline(query, category);
    res.json(result);
  } catch (err) {
    console.error('Lookup error:', err.message);
    // Fallback to local
    const result = lookupDevice(query, category);
    res.json(result);
  }
});

// GET all lenses across all cameras (for picking existing lenses)
router.get('/lenses/all', (_req, res) => {
  const lenses = db.prepare(
    `SELECT DISTINCT l.name, l.brand, l.focal_length, l.aperture, l.mount_type
     FROM lenses l ORDER BY l.brand, l.name`
  ).all();
  res.json(lenses);
});

// POST add lens to camera
router.post('/:id/lenses', (req, res) => {
  const device = db.prepare('SELECT * FROM devices WHERE id = ?').get(req.params.id);
  if (!device) return res.status(404).json({ error: 'Device not found' });
  if (device.category !== 'Cameras') {
    return res.status(400).json({ error: 'Lenses can only be added to cameras' });
  }

  const { name, brand, focal_length, aperture, mount_type, purchase_date, purchase_price, current_value, condition, notes } = req.body;
  if (!name) return res.status(400).json({ error: 'Lens name is required' });

  const id = uuidv4();
  db.prepare(`
    INSERT INTO lenses (id, device_id, name, brand, focal_length, aperture, mount_type,
      purchase_date, purchase_price, current_value, condition, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, req.params.id, name, brand || '', focal_length || '', aperture || '',
    mount_type || '', purchase_date || null, purchase_price || null,
    current_value || null, condition || 'Good', notes || '');

  const lens = db.prepare('SELECT * FROM lenses WHERE id = ?').get(id);
  res.status(201).json(lens);
});

// DELETE lens
router.delete('/:deviceId/lenses/:lensId', (req, res) => {
  const lens = db.prepare('SELECT * FROM lenses WHERE id = ? AND device_id = ?')
    .get(req.params.lensId, req.params.deviceId);
  if (!lens) return res.status(404).json({ error: 'Lens not found' });

  db.prepare('DELETE FROM lenses WHERE id = ?').run(req.params.lensId);
  res.json({ message: 'Lens deleted' });
});

export default router;
