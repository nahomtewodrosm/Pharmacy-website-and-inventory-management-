"use client";
import { T, useLanguage } from "@/components/language";


import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { formatPrice } from "@/lib/product";

export type ReportRow = {
  date: string;
  sales: number;
  refunds: number;
  items: number;
};
export type ReturnableSale = {
  id: string;
  productName: string;
  quantity: number;
  returnedQuantity: number;
  createdAt: string;
};
export type TopProduct = {
  id: string;
  name: string;
  quantity: number;
  total: number;
};

export function Reports({
  period,
  rows,
  sales,
  topProducts,
}: {
  period: string;
  rows: ReportRow[];
  sales: ReturnableSale[];
  topProducts: TopProduct[];
}) {
  const router = useRouter();
  const { t, language } = useLanguage();
  const [saleId, setSaleId] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [reason, setReason] = useState("");
  const [restock, setRestock] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [requestId, setRequestId] = useState(() => crypto.randomUUID());
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const selected = sales.find((s) => s.id === saleId);
  return (
    <div className="admin-shell">
      <header className="admin-header">
        <Link href="/admin"><T>{"Dashboard"}</T></Link>
        <Link href="/admin/catalog"><T>{"Catalog"}</T></Link>
      </header>
      <main className="admin-main">
        <div className="admin-title">
          <div>
            <span className="eyebrow-dot" /> <T>{"YOUR PHARMACY"}</T><h1>
              <T>{"Reports &"}</T>{" "}<em><T>{"returns."}</T></em>
            </h1>
            <p>
              <T>{"Sales and refunds are grouped by their transaction date in Addis Ababa time."}</T></p>
          </div>
        </div>
        <section className="admin-card">
          <div className="eyebrow"><T>{"REVENUE"}</T></div>
          <h2><T>{"Sales history"}</T></h2>
          <p className="admin-note">
            <T>{"Daily: last 30 days · Weekly: last 12 weeks · Monthly: last 365 days. The oldest period may be partial. Net revenue is gross sales minus refunds recorded during that period."}</T></p>
          <div className="report-tabs">
            {["day", "week", "month"].map((p) => (
              <Link
                key={p}
                href={`/admin/reports?period=${p}`}
                aria-current={p === period ? "page" : undefined}
              >
                {t(p === "day" ? "Daily" : p === "week" ? "Weekly" : "Monthly")}
              </Link>
            ))}
          </div>
          <div className="report-table-wrap">
            <table className="report-table">
              <thead>
                <tr>
                  <th><T>{"Period starting"}</T></th>
                  <th><T>{"Items sold"}</T></th>
                  <th><T>{"Gross sales"}</T></th>
                  <th><T>{"Refunds"}</T></th>
                  <th><T>{"Net revenue"}</T></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.date}>
                    <td>
                      {new Intl.DateTimeFormat(language === "am" ? "am-ET" : "en-ET", {
                        timeZone: "Africa/Addis_Ababa",
                        dateStyle: "medium",
                      }).format(new Date(row.date))}
                    </td>
                    <td>{row.items}</td>
                    <td>{formatPrice(row.sales)}</td>
                    <td>{formatPrice(row.refunds)}</td>
                    <td>{formatPrice(row.sales - row.refunds)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {rows.length === 0 && (
              <p className="admin-note"><T>{"No sales or returns in this period."}</T></p>
            )}
          </div>
        </section>
        <section className="admin-card recent-sales">
          <div className="eyebrow"><T>{"BEST SELLERS"}</T></div>
          <h2><T>{"Top products"}</T></h2>
          <p className="admin-note">
            <T>{"Ranked by units sold during the selected reporting window; returns are not deducted."}</T></p>
          <div className="admin-list">
            {topProducts.length === 0 && <p><T>{"No sales in this period."}</T></p>}
            {topProducts.map((p) => (
              <div key={p.id}>
                <span>
                  <strong>{p.name}</strong>
                  <small>{p.quantity} <T>{"sold"}</T></small>
                </span>
                <strong>{formatPrice(p.total)}</strong>
              </div>
            ))}
          </div>
        </section>
        <section className="admin-card recent-sales">
          <div className="eyebrow"><T>{"RETURNS"}</T></div>
          <h2><T>{"Record a return"}</T></h2>
          <p className="admin-note">
            <T>{"Only the latest 100 batch-tracked sales are available here. Recording a return does not transfer money. Restock only when an authorized pharmacist confirms the item is eligible for resale under applicable rules; expired batches cannot be restocked."}</T></p>
          <form
            className="sale-form return-form"
            onSubmit={async (event) => {
              event.preventDefault();
              setPending(true);
              setMessage("");
              try {
                const response = await fetch("/api/admin/returns", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    saleId,
                    quantity,
                    reason,
                    restock,
                    eligibleConfirmed: confirmed,
                    requestId,
                  }),
                });
                const data = await response.json();
                if (!response.ok)
                  throw new Error(data.error || "Could not record return.");
                setMessage("Return recorded. Refunds must be paid separately.");
                setSaleId("");
                setQuantity(1);
                setReason("");
                setRestock(false);
                setConfirmed(false);
                setRequestId(crypto.randomUUID());
                router.refresh();
              } catch (error) {
                setMessage(
                  error instanceof Error
                    ? error.message
                    : "Could not record return.",
                );
              } finally {
                setPending(false);
              }
            }}
          >
            <label htmlFor="return-sale"><T>{"Sale"}</T></label>
            <select
              id="return-sale"
              required
              value={saleId}
              onChange={(e) => {
                setSaleId(e.target.value);
                setQuantity(1);
              }}
            >
              <option value=""><T>{"Select a sale"}</T></option>
              {sales.map((s) => (
                <option value={s.id} key={s.id}>
                  {s.productName} ·{" "}
                  {new Intl.DateTimeFormat(language === "am" ? "am-ET" : "en-ET", {
                    timeZone: "Africa/Addis_Ababa",
                    dateStyle: "medium",
                    timeStyle: "short",
                  }).format(new Date(s.createdAt))}{" "}
                  · {s.quantity - s.returnedQuantity} <T>{"returnable"}</T></option>
              ))}
            </select>
            <label htmlFor="return-quantity"><T>{"Quantity"}</T></label>
            <input
              id="return-quantity"
              type="number"
              min="1"
              max={selected ? selected.quantity - selected.returnedQuantity : 1}
              required
              value={quantity}
              onChange={(e) => setQuantity(Number(e.target.value))}
            />
            <label htmlFor="return-reason"><T>{"Reason"}</T></label>
            <input
              id="return-reason"
              required
              minLength={3}
              maxLength={250}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
            <label className="check-label">
              <input
                type="checkbox"
                checked={restock}
                onChange={(e) => {
                  setRestock(e.target.checked);
                  setConfirmed(false);
                }}
              />{" "}
              <T>{"Restock this return"}</T></label>
            {restock && (
              <label className="check-label">
                <input
                  type="checkbox"
                  required
                  checked={confirmed}
                  onChange={(e) => setConfirmed(e.target.checked)}
                />{" "}
                <T>{"I confirm these items are eligible for resale."}</T></label>
            )}
            <button
              className="primary-btn full"
              disabled={pending}
              aria-busy={pending}
            >
              {t(pending ? "Recording return..." : "Record return")}
            </button>
          </form>
          {message && (
            <p className="form-message" role="status">
              {t(message)}
            </p>
          )}
        </section>
      </main>
    </div>
  );
}
