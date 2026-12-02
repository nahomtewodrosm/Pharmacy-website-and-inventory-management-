'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin123';
const DATA_FILE = process.env.DATA_FILE || path.join(__dirname, 'data', 'db.json');
const PUBLIC_DIR = path.join(__dirname, 'public');
const EXPIRY_WARN_DAYS = 60;

let db = { medicines: [], sales: [], messages: [], seq: 1 };
if (fs.existsSync(DATA_FILE)) db = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
function save() {
  fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
  fs.writeFileSync(DATA_FILE, JSON.stringify(db, null, 2));
}
const nextId = () => db.seq++;
const sessions = new Map();

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (c) => { data += c; if (data.length > 1e6) { reject(new HttpError(413, 'Body too large')); req.destroy(); } });
    req.on('end', () => {
      try { resolve(data ? JSON.parse(data) : {}); } catch { reject(new HttpError(400, 'Invalid JSON')); }
    });
  });
}

const str = (v, max = 500) => String(v == null ? '' : v).trim().slice(0, max);
const num = (v) => (v === '' || v == null ? NaN : Number(v));
function today() { return new Date().toISOString().slice(0, 10); }

function requireAdmin(req) {
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token || !sessions.has(token)) throw new HttpError(401, 'Admin login required');
}

function publicMedicine(m) {
  return {
    id: m.id, name: m.name, category: m.category, description: m.description,
    price: m.price, status: m.stock <= 0 ? 'out_of_stock' : m.stock <= m.reorderLevel ? 'low_stock' : 'in_stock',
  };
}

function parseMedicine(b, partial) {
  const out = {};
  if (!partial || b.name !== undefined) { out.name = str(b.name, 120); if (!out.name) throw new HttpError(400, 'Name is required'); }
  if (!partial || b.category !== undefined) out.category = str(b.category, 60) || 'General';
  if (!partial || b.description !== undefined) out.description = str(b.description, 1000);
  if (!partial || b.supplier !== undefined) out.supplier = str(b.supplier, 120);
  if (!partial || b.expiryDate !== undefined) {
    out.expiryDate = str(b.expiryDate, 10);
    if (out.expiryDate && !/^\d{4}-\d{2}-\d{2}$/.test(out.expiryDate)) throw new HttpError(400, 'Invalid expiry date');
  }
  for (const [k, def] of [['price', null], ['costPrice', 0], ['stock', 0], ['reorderLevel', 10]]) {
    if (!partial || b[k] !== undefined) {
      const v = b[k] === undefined || b[k] === '' ? (def === null ? NaN : def) : num(b[k]);
      if (!Number.isFinite(v) || v < 0) throw new HttpError(400, `Invalid ${k}`);
      if ((k === 'stock' || k === 'reorderLevel') && !Number.isInteger(v)) throw new HttpError(400, `Invalid ${k}`);
      out[k] = v;
    }
  }
  return out;
}

function stats() {
  const t = today();
  const todays = db.sales.filter((s) => s.date.slice(0, 10) === t);
  const sum = (arr) => arr.reduce((a, s) => a + s.total, 0);
  const lowStock = db.medicines.filter((m) => m.stock <= m.reorderLevel)
    .map((m) => ({ id: m.id, name: m.name, stock: m.stock, reorderLevel: m.reorderLevel, soldToday: todays.filter((s) => s.medicineId === m.id).reduce((a, s) => a + s.quantity, 0) }))
    .sort((a, b) => a.stock - b.stock);
  const limit = new Date(Date.now() + EXPIRY_WARN_DAYS * 864e5).toISOString().slice(0, 10);
  const expiring = db.medicines.filter((m) => m.expiryDate && m.expiryDate <= limit)
    .map((m) => ({ id: m.id, name: m.name, expiryDate: m.expiryDate, stock: m.stock, expired: m.expiryDate < t }))
    .sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));
  const profit = (arr) => arr.reduce((a, s) => a + (s.price - (s.costPrice || 0)) * s.quantity, 0);
  return {
    todayItemsSold: todays.reduce((a, s) => a + s.quantity, 0),
    todayRevenue: sum(todays),
    todayProfit: profit(todays),
    totalRevenue: sum(db.sales),
    totalProfit: profit(db.sales),
    totalMedicines: db.medicines.length,
    inventoryValue: db.medicines.reduce((a, m) => a + m.stock * (m.costPrice || 0), 0),
    unreadMessages: db.messages.filter((m) => m.status === 'new').length,
    lowStock, expiring,
    soldCounter: db.medicines.map((m) => {
      const s = db.sales.filter((x) => x.medicineId === m.id);
      return { id: m.id, name: m.name, sold: s.reduce((a, x) => a + x.quantity, 0), revenue: sum(s) };
    }).sort((a, b) => b.sold - a.sold),
  };
}

function sell(b) {
  const m = db.medicines.find((x) => x.id === Number(b.medicineId));
  if (!m) throw new HttpError(404, 'Medicine not found');
  const quantity = num(b.quantity);
  if (!Number.isInteger(quantity) || quantity < 1) throw new HttpError(400, 'Invalid quantity');
  if (quantity > m.stock) throw new HttpError(400, `Only ${m.stock} in stock`);
  const price = b.price === undefined || b.price === '' ? m.price : num(b.price);
  if (!Number.isFinite(price) || price < 0) throw new HttpError(400, 'Invalid price');
  m.stock -= quantity;
  const sale = {
    id: nextId(), medicineId: m.id, name: m.name, quantity, price, costPrice: m.costPrice || 0,
    total: Math.round(price * quantity * 100) / 100, customer: str(b.customer, 120), date: new Date().toISOString(),
  };
  db.sales.push(sale);
  save();
  return sale;
}

const routes = [];
const route = (method, pattern, admin, handler) => routes.push({ method, re: new RegExp('^' + pattern.replace(/:\w+/g, '(\\d+)') + '$'), admin, handler });

route('GET', '/api/medicines', false, ({ query }) => {
  const q = str(query.get('q')).toLowerCase();
  return db.medicines.filter((m) => !q || m.name.toLowerCase().includes(q) || m.category.toLowerCase().includes(q)).map(publicMedicine);
});
route('POST', '/api/messages', false, ({ body }) => {
  const msg = {
    id: nextId(), code: crypto.randomBytes(4).toString('hex'), name: str(body.name, 100), contact: str(body.contact, 100),
    type: body.type === 'availability' ? 'availability' : 'request', medicine: str(body.medicine, 120),
    message: str(body.message, 2000), status: 'new', reply: '', createdAt: new Date().toISOString(),
  };
  if (!msg.name || !msg.contact || !msg.message) throw new HttpError(400, 'Name, contact and message are required');
  db.messages.push(msg);
  save();
  return { id: msg.id, code: msg.code };
});
route('GET', '/api/messages/:id', false, ({ params, query }) => {
  const m = db.messages.find((x) => x.id === Number(params[0]));
  const code = str(query.get('code'));
  if (!m || code.length !== m.code.length || !crypto.timingSafeEqual(Buffer.from(code), Buffer.from(m.code))) throw new HttpError(404, 'Message not found');
  return { id: m.id, type: m.type, medicine: m.medicine, message: m.message, status: m.status, reply: m.reply, createdAt: m.createdAt };
});
route('POST', '/api/admin/login', false, ({ body }) => {
  const a = crypto.createHash('sha256').update(String(body.password || '')).digest();
  const b = crypto.createHash('sha256').update(ADMIN_PASSWORD).digest();
  if (!crypto.timingSafeEqual(a, b)) throw new HttpError(401, 'Wrong password');
  const token = crypto.randomBytes(24).toString('hex');
  sessions.set(token, Date.now());
  return { token };
});
route('GET', '/api/admin/medicines', true, () => db.medicines);
route('POST', '/api/admin/medicines', true, ({ body }) => {
  const m = { id: nextId(), ...parseMedicine(body, false), createdAt: new Date().toISOString() };
  db.medicines.push(m); save(); return m;
});
route('PUT', '/api/admin/medicines/:id', true, ({ params, body }) => {
  const m = db.medicines.find((x) => x.id === Number(params[0]));
  if (!m) throw new HttpError(404, 'Medicine not found');
  Object.assign(m, parseMedicine(body, true)); save(); return m;
});
route('DELETE', '/api/admin/medicines/:id', true, ({ params }) => {
  const i = db.medicines.findIndex((x) => x.id === Number(params[0]));
  if (i < 0) throw new HttpError(404, 'Medicine not found');
  db.medicines.splice(i, 1); save(); return { ok: true };
});
route('POST', '/api/admin/medicines/:id/restock', true, ({ params, body }) => {
  const m = db.medicines.find((x) => x.id === Number(params[0]));
  if (!m) throw new HttpError(404, 'Medicine not found');
  const q = num(body.quantity);
  if (!Number.isInteger(q) || q < 1) throw new HttpError(400, 'Invalid quantity');
  m.stock += q; save(); return m;
});
route('POST', '/api/admin/sales', true, ({ body }) => sell(body));
route('GET', '/api/admin/sales', true, () => db.sales.slice().reverse());
route('GET', '/api/admin/sales.csv', true, () => {
  const rows = [['id', 'date', 'medicine', 'quantity', 'unit_price', 'total', 'customer']];
  for (const s of db.sales) rows.push([s.id, s.date, s.name, s.quantity, s.price, s.total, s.customer]);
  const esc = (v) => { let s = String(v); if (/^[=+\-@]/.test(s)) s = "'" + s; return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  return { csv: rows.map((r) => r.map(esc).join(',')).join('\n') };
});
route('GET', '/api/admin/stats', true, () => stats());
route('GET', '/api/admin/messages', true, () => db.messages.slice().reverse());
route('POST', '/api/admin/messages/:id/reply', true, ({ params, body }) => {
  const m = db.messages.find((x) => x.id === Number(params[0]));
  if (!m) throw new HttpError(404, 'Message not found');
  m.reply = str(body.reply, 2000);
  m.status = m.reply ? 'replied' : 'read';
  save(); return m;
});

const MIME = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml' };

async function handle(req, res) {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname.startsWith('/api/')) {
    for (const r of routes) {
      const m = url.pathname.match(r.re);
      if (r.method !== req.method || !m) continue;
      if (r.admin) requireAdmin(req);
      const body = req.method === 'GET' || req.method === 'DELETE' ? {} : await readBody(req);
      const result = r.handler({ params: m.slice(1), body, query: url.searchParams });
      if (result && result.csv !== undefined) {
        res.writeHead(200, { 'Content-Type': 'text/csv', 'Content-Disposition': 'attachment; filename="sales.csv"' });
        return res.end(result.csv);
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify(result));
    }
    throw new HttpError(404, 'Not found');
  }
  let file = url.pathname === '/' ? '/index.html' : url.pathname === '/admin' ? '/admin.html' : url.pathname;
  const full = path.join(PUBLIC_DIR, path.normalize(file));
  if (!full.startsWith(PUBLIC_DIR + path.sep) || !fs.existsSync(full) || !fs.statSync(full).isFile()) throw new HttpError(404, 'Not found');
  res.writeHead(200, { 'Content-Type': MIME[path.extname(full)] || 'application/octet-stream' });
  fs.createReadStream(full).pipe(res);
}

const server = http.createServer((req, res) => {
  handle(req, res).catch((e) => {
    const status = e.status || 500;
    if (status === 500) console.error(e);
    if (!res.headersSent) res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: status === 500 ? 'Server error' : e.message }));
  });
});

if (require.main === module) server.listen(PORT, () => console.log(`Pharmacy app on http://localhost:${PORT}`));
module.exports = server;
