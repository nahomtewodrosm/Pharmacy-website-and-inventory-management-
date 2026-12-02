# Pharmacy website and inventory management

Zero-dependency Node.js app (Node 18+).

```
npm start          # http://localhost:3000  (admin at /admin)
npm test
```
Set `ADMIN_PASSWORD` (default `admin123`), `PORT`, `DATA_FILE` as needed. Data is stored in `data/db.json`.

Features: public medicine catalogue with search and stock status; request/availability messages with reply lookup;
admin login, medicine CRUD, restock, sales recording with per-medicine sold counters, today's sales/revenue/profit,
low-stock and expiry alerts, inventory value, messages inbox with replies, CSV export.
