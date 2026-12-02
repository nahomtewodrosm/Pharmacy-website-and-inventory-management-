const test = require('node:test');
const assert = require('node:assert');
const os = require('node:os');
const path = require('node:path');
process.env.DATA_FILE = path.join(os.tmpdir(), `pharm-${process.pid}.json`);
process.env.ADMIN_PASSWORD = 'pw';
const server = require('../server');

let base;
test.before(() => new Promise((r) => server.listen(0, () => { base = `http://localhost:${server.address().port}`; r(); })));
test.after(() => server.close());
const call = async (p, method = 'GET', body, token) => {
  const r = await fetch(base + p, { method, headers: token ? { Authorization: 'Bearer ' + token } : {}, body: body && JSON.stringify(body) });
  return { status: r.status, data: await r.json() };
};

test('full flow', async () => {
  assert.strictEqual((await call('/api/admin/stats')).status, 401);
  assert.strictEqual((await call('/api/admin/login', 'POST', { password: 'x' })).status, 401);
  const { token } = (await call('/api/admin/login', 'POST', { password: 'pw' })).data;
  const med = (await call('/api/admin/medicines', 'POST', { name: 'Paracetamol', price: 2, costPrice: 1, stock: 12, reorderLevel: 10 }, token)).data;
  assert.strictEqual((await call('/api/medicines')).data[0].status, 'in_stock');
  assert.strictEqual((await call('/api/admin/sales', 'POST', { medicineId: med.id, quantity: 99 }, token)).status, 400);
  const sale = (await call('/api/admin/sales', 'POST', { medicineId: med.id, quantity: 3 }, token)).data;
  assert.strictEqual(sale.total, 6);
  const stats = (await call('/api/admin/stats', 'GET', null, token)).data;
  assert.strictEqual(stats.todayItemsSold, 3);
  assert.strictEqual(stats.todayRevenue, 6);
  assert.strictEqual(stats.lowStock[0].name, 'Paracetamol');
  assert.strictEqual(stats.soldCounter[0].sold, 3);
  const m = (await call('/api/messages', 'POST', { name: 'A', contact: 'a@b.c', message: 'Do you have X?' })).data;
  assert.strictEqual((await call(`/api/messages/${m.id}?code=bad`)).status, 404);
  await call(`/api/admin/messages/${m.id}/reply`, 'POST', { reply: 'Yes' }, token);
  assert.strictEqual((await call(`/api/messages/${m.id}?code=${m.code}`)).data.reply, 'Yes');
});
