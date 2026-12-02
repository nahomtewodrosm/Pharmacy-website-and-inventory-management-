const $ = (s) => document.querySelector(s);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (n) => '$' + Number(n).toFixed(2);
let token = sessionStorage.getItem('token');
let meds = [];
async function api(path, method = 'GET', body) {
  const r = await fetch(path, { method, headers: { Authorization: 'Bearer ' + token }, body: body ? JSON.stringify(body) : undefined });
  if (r.status === 401) { logout(); throw new Error('Login required'); }
  if (path.endsWith('.csv')) return r.text();
  const d = await r.json();
  if (!r.ok) throw new Error(d.error);
  return d;
}
function logout() { token = null; sessionStorage.removeItem('token'); $('#panel').style.display = 'none'; $('#login').style.display = ''; }
$('#logout').onclick = (e) => { e.preventDefault(); logout(); };
function flash(sel, text) { const el = $(sel); el.textContent = text; el.classList.add('show'); }
$('#loginForm').onsubmit = async (e) => {
  e.preventDefault();
  const r = await fetch('/api/admin/login', { method: 'POST', body: JSON.stringify(Object.fromEntries(new FormData(e.target))) });
  const d = await r.json();
  if (!r.ok) return flash('#loginErr', d.error);
  token = d.token; sessionStorage.setItem('token', token); start();
};
async function refresh() {
  const [s, m, sales, msgs] = await Promise.all([api('/api/admin/stats'), api('/api/admin/medicines'), api('/api/admin/sales'), api('/api/admin/messages')]);
  meds = m;
  $('#stats').innerHTML = [['Items sold today', s.todayItemsSold], ['Revenue today', money(s.todayRevenue)], ['Profit today', money(s.todayProfit)],
    ['Total revenue', money(s.totalRevenue)], ['Total profit', money(s.totalProfit)], ['Medicines', s.totalMedicines], ['Inventory value', money(s.inventoryValue)], ['New messages', s.unreadMessages]]
    .map(([k, v]) => `<div class="stat">${k}<b>${v}</b></div>`).join('');
  $('#alerts').innerHTML = s.lowStock.map((x) => `<div class="alert ${x.stock === 0 ? 'bad' : ''}"><b>${esc(x.name)}</b>: ${x.stock} left (reorder at ${x.reorderLevel}) · sold today: ${x.soldToday}</div>`).join('')
    + s.expiring.map((x) => `<div class="alert ${x.expired ? 'bad' : ''}"><b>${esc(x.name)}</b> ${x.expired ? 'EXPIRED' : 'expires'} ${esc(x.expiryDate)} (${x.stock} in stock)</div>`).join('') || '<p>All good – no alerts.</p>';
  $('#saleMed').innerHTML = m.map((x) => `<option value="${x.id}">${esc(x.name)} (${x.stock} in stock, ${money(x.price)})</option>`).join('');
  const sold = Object.fromEntries(s.soldCounter.map((x) => [x.id, x]));
  $('#inv').innerHTML = '<tr><th>Name</th><th>Category</th><th>Price</th><th>Stock</th><th>Reorder</th><th>Expiry</th><th>Sold</th><th>Revenue</th><th></th></tr>' +
    m.map((x) => `<tr><td>${esc(x.name)}</td><td>${esc(x.category)}</td><td>${money(x.price)}</td><td>${x.stock}</td><td>${x.reorderLevel}</td><td>${esc(x.expiryDate)}</td><td>${sold[x.id].sold}</td><td>${money(sold[x.id].revenue)}</td>
    <td><button class="sec" data-act="restock" data-id="${x.id}">Restock</button> <button class="sec" data-act="edit" data-id="${x.id}">Edit</button> <button class="danger" data-act="del" data-id="${x.id}">Delete</button></td></tr>`).join('');
  $('#sales').innerHTML = '<tr><th>Date</th><th>Medicine</th><th>Qty</th><th>Unit</th><th>Total</th><th>Customer</th></tr>' +
    sales.map((x) => `<tr><td>${esc(new Date(x.date).toLocaleString())}</td><td>${esc(x.name)}</td><td>${x.quantity}</td><td>${money(x.price)}</td><td>${money(x.total)}</td><td>${esc(x.customer)}</td></tr>`).join('');
  $('#messages').innerHTML = msgs.map((x) => `<div class="card" style="margin-bottom:10px"><b>#${x.id} ${esc(x.name)}</b> (${esc(x.contact)}) · ${x.type === 'request' ? 'Request' : 'Availability'}: ${esc(x.medicine)} · <i>${x.status}</i>
    <p>${esc(x.message)}</p><form data-id="${x.id}" class="reply"><div class="full"><input name="reply" placeholder="Reply…" value="${esc(x.reply)}"></div><div><button>Send reply</button></div></form></div>`).join('') || '<p>No messages.</p>';
}
$('#inv').onclick = async (e) => {
  const b = e.target.closest('button'); if (!b) return;
  const id = Number(b.dataset.id), m = meds.find((x) => x.id === id);
  try {
    if (b.dataset.act === 'restock') { const q = prompt('Quantity to add to ' + m.name); if (q) await api(`/api/admin/medicines/${id}/restock`, 'POST', { quantity: q }); }
    if (b.dataset.act === 'del' && confirm('Delete ' + m.name + '?')) await api('/api/admin/medicines/' + id, 'DELETE');
    if (b.dataset.act === 'edit') { for (const [k, v] of Object.entries(m)) { const f = $('#medForm').elements[k]; if (f) f.value = v; } window.scrollTo(0, $('#medForm').offsetTop); return; }
    refresh();
  } catch (err) { alert(err.message); }
};
$('#medForm').onsubmit = async (e) => {
  e.preventDefault();
  const f = Object.fromEntries(new FormData(e.target)); const id = f.id; delete f.id;
  try { await api(id ? '/api/admin/medicines/' + id : '/api/admin/medicines', id ? 'PUT' : 'POST', f); e.target.reset(); $('#medMsg').classList.remove('show'); refresh(); }
  catch (err) { flash('#medMsg', err.message); }
};
$('#medForm').onreset = () => setTimeout(() => { $('#medForm').elements.id.value = ''; });
$('#saleForm').onsubmit = async (e) => {
  e.preventDefault();
  try { const s = await api('/api/admin/sales', 'POST', Object.fromEntries(new FormData(e.target))); flash('#saleMsg', `Recorded ${s.quantity} × ${s.name} = ${money(s.total)}`); refresh(); }
  catch (err) { flash('#saleMsg', err.message); }
};
$('#messages').onsubmit = async (e) => {
  e.preventDefault();
  try { await api(`/api/admin/messages/${e.target.dataset.id}/reply`, 'POST', { reply: e.target.elements.reply.value }); refresh(); } catch (err) { alert(err.message); }
};
$('#csv').onclick = async () => {
  const text = await api('/api/admin/sales.csv');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' })); a.download = 'sales.csv'; a.click();
};
function start() { $('#login').style.display = 'none'; $('#panel').style.display = ''; refresh().catch(() => {}); }
if (token) start();
