const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_FILE = path.join(__dirname, 'data', 'orders.json');

const ADMIN_USER = process.env.ADMIN_USER || 'admin';
const ADMIN_PASS = process.env.ADMIN_PASS || 'admin123';

const PRODUCT = {
  name: '潔顏精萃膠原煥膚露',
  unitPrice: 890,
  tiers: { 1: 0, 2: 0.1, 3: 0.2 },
};

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

function readOrders() {
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    return JSON.parse(raw);
  } catch (e) {
    return [];
  }
}

function writeOrders(orders) {
  fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
  fs.writeFileSync(DATA_FILE, JSON.stringify(orders, null, 2), 'utf8');
}

function newOrderId() {
  const ts = Date.now().toString(36).toUpperCase();
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `ORD${ts}${rand}`;
}

function calcAmount(qty) {
  const discount = PRODUCT.tiers[qty] || 0;
  return Math.round(PRODUCT.unitPrice * qty * (1 - discount));
}

function newToken() {
  return Buffer.from(`${ADMIN_USER}:${Date.now()}`).toString('base64');
}

function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.replace(/^Bearer\s+/i, '');
  if (!token) return res.status(401).json({ error: 'missing token' });
  try {
    const decoded = Buffer.from(token, 'base64').toString('utf8');
    const [user, ts] = decoded.split(':');
    if (user !== ADMIN_USER) return res.status(401).json({ error: 'invalid token' });
    if (!ts || Date.now() - Number(ts) > 12 * 60 * 60 * 1000) {
      return res.status(401).json({ error: 'token expired' });
    }
    next();
  } catch (e) {
    return res.status(401).json({ error: 'invalid token' });
  }
}

app.post('/api/orders', (req, res) => {
  const { name, phone, address, quantity, payment, shipping, note } = req.body || {};
  const errors = [];
  if (!name || typeof name !== 'string' || name.trim().length < 2) errors.push('收件人姓名');
  if (!phone || !/^09\d{8}$/.test(String(phone).replace(/[-\s]/g, ''))) errors.push('行動電話格式');
  if (!address || typeof address !== 'string' || address.trim().length < 5) errors.push('收件地址');
  const qty = Number(quantity);
  if (!Number.isInteger(qty) || qty < 1 || qty > 10) errors.push('數量');
  if (!['cod', 'credit', 'atm'].includes(payment)) errors.push('付款方式');
  if (!['home', '711', 'familymart'].includes(shipping)) errors.push('配送方式');
  if (errors.length) return res.status(400).json({ error: '欄位錯誤', fields: errors });

  const order = {
    id: newOrderId(),
    createdAt: new Date().toISOString(),
    status: 'pending',
    product: PRODUCT.name,
    name: name.trim(),
    phone: String(phone).replace(/[-\s]/g, ''),
    address: address.trim(),
    quantity: qty,
    payment,
    shipping,
    note: (note || '').toString().trim(),
    amount: calcAmount(qty),
  };

  const orders = readOrders();
  orders.unshift(order);
  writeOrders(orders);

  res.json({ ok: true, orderId: order.id, amount: order.amount });
});

app.post('/api/admin/login', (req, res) => {
  const { username, password } = req.body || {};
  if (username !== ADMIN_USER || password !== ADMIN_PASS) {
    return res.status(401).json({ error: '帳號或密碼錯誤' });
  }
  res.json({ ok: true, token: newToken() });
});

app.get('/api/admin/orders', requireAuth, (req, res) => {
  const { status, keyword } = req.query;
  let orders = readOrders();
  if (status && status !== 'all') orders = orders.filter((o) => o.status === status);
  if (keyword) {
    const kw = String(keyword).toLowerCase();
    orders = orders.filter(
      (o) => o.name.toLowerCase().includes(kw) || o.phone.includes(kw) || o.id.toLowerCase().includes(kw),
    );
  }
  const stats = {
    total: readOrders().length,
    today: readOrders().filter((o) => o.createdAt.slice(0, 10) === new Date().toISOString().slice(0, 10)).length,
    revenue: readOrders().reduce((sum, o) => sum + (o.amount || 0), 0),
  };
  res.json({ orders, stats });
});

app.patch('/api/admin/orders/:id', requireAuth, (req, res) => {
  const { status } = req.body || {};
  if (!['pending', 'shipped', 'completed', 'cancelled'].includes(status)) {
    return res.status(400).json({ error: 'invalid status' });
  }
  const orders = readOrders();
  const idx = orders.findIndex((o) => o.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'order not found' });
  orders[idx].status = status;
  writeOrders(orders);
  res.json({ ok: true, order: orders[idx] });
});

app.get('/api/admin/orders.csv', requireAuth, (req, res) => {
  const orders = readOrders();
  const header = ['訂單編號', '時間', '狀態', '姓名', '電話', '地址', '數量', '付款方式', '配送方式', '金額', '備註'];
  const lines = [header.join(',')];
  for (const o of orders) {
    const row = [
      o.id,
      o.createdAt,
      o.status,
      o.name,
      o.phone,
      o.address,
      o.quantity,
      o.payment,
      o.shipping,
      o.amount,
      o.note || '',
    ].map((v) => `"${String(v).replace(/"/g, '""')}"`);
    lines.push(row.join(','));
  }
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="orders-${Date.now()}.csv"`);
  res.send('﻿' + lines.join('\n'));
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
