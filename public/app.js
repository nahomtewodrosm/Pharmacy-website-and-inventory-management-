const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const labels = { in_stock: 'In stock', low_stock: 'Low stock', out_of_stock: 'Out of stock' };
async function load() {
  const r = await fetch('/api/medicines?q=' + encodeURIComponent($('#search').value));
  const list = await r.json();
  $('#list').innerHTML = list.map((m) => `<div class="card"><h3>${esc(m.name)}</h3><small>${esc(m.category)}</small>
  <p>${esc(m.description)}</p><span class="price">$${m.price.toFixed(2)}</span> <span class="badge ${m.status}">${labels[m.status]}</span></div>`).join('') || '<p>No medicines found.</p>';
}
$('#search').addEventListener('input', load);
function show(el, html) { el.innerHTML = html; el.classList.add('show'); }
$('#msgForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const r = await fetch('/api/messages', { method: 'POST', body: JSON.stringify(Object.fromEntries(new FormData(e.target))) });
  const d = await r.json();
  if (!r.ok) return show($('#sent'), esc(d.error));
  show($('#sent'), `Sent! Save your message # <b>${d.id}</b> and code <b>${esc(d.code)}</b> to check the reply.`);
  e.target.reset();
});
$('#checkForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = Object.fromEntries(new FormData(e.target));
  const r = await fetch(`/api/messages/${encodeURIComponent(f.id)}?code=${encodeURIComponent(f.code)}`);
  const d = await r.json();
  if (!r.ok) return show($('#reply'), esc(d.error));
  show($('#reply'), `<b>Your message:</b> ${esc(d.message)}<br><b>Pharmacy reply:</b> ${d.reply ? esc(d.reply) : '<i>No reply yet</i>'}`);
});
load();
