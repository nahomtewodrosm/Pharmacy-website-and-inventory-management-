"use client";
import { T } from "@/components/language";


import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Leaf,
  LockKeyhole,
  LogOut,
  Package,
  ShoppingBag,
} from "lucide-react";
import { formatPrice, type Product } from "@/lib/product";
import type { Discount } from "@/lib/discount";
import { DiscountManager } from "@/components/discount-manager";
import { useLanguage } from "@/components/language";
import { ListControls, usePagedList } from "@/components/paged-list";

type Sale = {
  id: string;
  productName: string;
  quantity: number;
  totalCents: number;
  createdAt: string;
  returnedQuantity: number;
};
export function AdminDashboard({
  authenticated,
  products,
  sales,
  todayRevenue,
  todayItems,
  todayCount,
  discount,
}: {
  authenticated: boolean;
  products: Product[];
  sales: Sale[];
  todayRevenue: number;
  todayItems: number;
  todayCount: number;
  discount: Discount | null;
}) {
  const router = useRouter();
  const { t, language } = useLanguage();
  const salesList = usePagedList("sales", sales);
  const [password, setPassword] = useState("");
  const [productId, setProductId] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const [requestId, setRequestId] = useState(() => crypto.randomUUID());

  async function submit(url: string, body?: object) {
    setPending(true);
    setMessage("");
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body || {}),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Something went wrong.");
      return true;
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Something went wrong.",
      );
      return false;
    } finally {
      setPending(false);
    }
  }

  if (!authenticated)
    return (
      <main className="admin-login">
        <Link href="/" className="back-link">
          <ArrowLeft size={15} /> <T>{"Back to shop"}</T></Link>
        <div className="login-card">
          <span className="login-icon">
            <LockKeyhole size={22} />
          </span>
          <div className="eyebrow">
            <span className="eyebrow-dot" /> <T>{"PHARMACY WORKSPACE"}</T></div>
          <h1>
            <T>{"Welcome"}</T>{" "}<em><T>{"back."}</T></em>
          </h1>
          <p><T>{"Sign in to manage your pharmacy."}</T></p>
          <form
            onSubmit={async (event) => {
              event.preventDefault();
              if (await submit("/api/admin/login", { password })) {
                setPassword("");
                router.refresh();
              }
            }}
          >
            <label htmlFor="password"><T>{"Admin password"}</T></label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="current-password"
            />
            <button
              className="primary-btn full"
              disabled={pending}
              aria-busy={pending}
            >
              {t(pending ? "Signing in..." : "Sign in")} <ArrowRight size={16} />
            </button>
          </form>
          {message && (
            <p className="form-message" role="alert">
              {t(message)}
            </p>
          )}
          <small><T>{"Admin access must be configured on the server."}</T></small>
        </div>
      </main>
    );

  return (
    <div className="admin-shell">
      <header className="admin-header">
        <Link href="/" className="brand">
          <span>
            <T>{"Pharmacy"}</T><small><T>{"ADMIN WORKSPACE"}</T></small>
          </span>
        </Link>
        <div>
          <Link href="/admin/catalog"><T>{"Catalog"}</T></Link>
          <Link href="/admin/reports"><T>{"Reports"}</T></Link>
          <Link href="/"><T>{"View storefront"}</T></Link>
          <button
            onClick={async () => {
              if (await submit("/api/admin/logout")) router.refresh();
            }}
            disabled={pending}
            aria-busy={pending}
          >
            <LogOut size={15} /> {t(pending ? "Signing out..." : "Sign out")}
          </button>
        </div>
      </header>
      <main className="admin-main">
        <div className="admin-title">
          <div>
            <span className="eyebrow-dot" /> <T>{"YOUR PHARMACY AT A GLANCE"}</T><h1>
              <T>{"Good to see"}</T>{" "}<em><T>{"you."}</T></em>
            </h1>
            <p><T>{"Here's what's happening in your pharmacy today."}</T></p>
          </div>
          <span className="date-pill">
            {new Intl.DateTimeFormat(language === "am" ? "am-ET" : "en-ET", {
              timeZone: "Africa/Addis_Ababa",
              dateStyle: "long",
            }).format(new Date())}
          </span>
        </div>
        <div className="inbox-actions">
          <a className="outline-btn" href="#orders">
            <T>{"Orders"}</T></a>
          <a className="outline-btn" href="#messages">
            <T>{"Contact messages"}</T></a>
          <a className="outline-btn" href="#accounts">
            <T>{"Manage accounts"}</T></a>
          <a className="outline-btn" href="#discount"><T>{"Discount"}</T></a>
        </div>
        <div className="stats-grid">
          <div className="stat-card">
            <span>
              <BarChart3 size={17} /> <T>{"TODAY'S REVENUE"}</T></span>
            <strong>{formatPrice(todayRevenue)}</strong>
            <small><T>{"Recorded sales and delivery fees · Addis Ababa time"}</T></small>
          </div>
          <div className="stat-card">
            <span>
              <ShoppingBag size={17} /> <T>{"ITEMS SOLD TODAY"}</T></span>
            <strong>{todayItems}</strong>
            <small><T>{"Across"}</T>{" "}{todayCount} <T>{"recorded sale lines"}</T></small>
          </div>
          <div className="stat-card">
            <span>
              <Package size={17} /> <T>{"LOW OR OUT OF STOCK"}</T></span>
            <strong>
              {products.filter((p) => p.stock <= p.lowStockThreshold).length}
            </strong>
            <small><T>{"Items that need your attention"}</T></small>
          </div>
        </div>
        <div className="admin-grid">
          <section className="admin-card">
            <div className="admin-card-heading">
              <div>
                <div className="eyebrow"><T>{"QUICK ACTION"}</T></div>
                <h2><T>{"Record a sale"}</T></h2>
                <p><T>{"For a walk-in or phone order."}</T></p>
              </div>
              <span className="admin-icon">
                <ShoppingBag size={18} />
              </span>
            </div>
            <form
              className="sale-form"
              onSubmit={async (event) => {
                event.preventDefault();
                if (
                  await submit("/api/admin/sales", {
                    productId,
                    quantity,
                    requestId,
                    expectedUnitPriceCents: products.find((p) => p.id === productId)?.priceCents,
                  })
                ) {
                  setMessage("Sale recorded successfully.");
                  setProductId("");
                  setQuantity(1);
                  setRequestId(crypto.randomUUID());
                  router.refresh();
                }
              }}
            >
              <label htmlFor="product"><T>{"Medicine"}</T></label>
              <select
                id="product"
                value={productId}
                onChange={(e) => setProductId(e.target.value)}
                required
              >
                <option value=""><T>{"Select an available product"}</T></option>
                {products
                  .filter((p) => p.stock > 0 && !p.prescriptionRequired)
                  .map((p) => (
                    <option value={p.id} key={p.id}>
                      {p.name} · {p.stock} <T>{"available ·"}</T>{" "}
                      {formatPrice(p.priceCents)}
                    </option>
                  ))}
              </select>
              <label htmlFor="quantity"><T>{"Quantity"}</T></label>
              <input
                id="quantity"
                type="number"
                min="1"
                max="10000"
                value={quantity}
                onChange={(e) => setQuantity(Number(e.target.value))}
                required
              />
              <button
                className="primary-btn full"
                disabled={pending}
                aria-busy={pending}
              >
                {t(pending ? "Recording sale..." : "Record sale")}{" "}
                <ArrowRight size={16} />
              </button>
            </form>
            <p className="admin-note">
              <T>{"Prescription medicines are unavailable for quick sales until prescription review is implemented. Displayed prices include VAT"}</T>{discount && <> {t("and the")} {discount.percent}% {t("limited-time discount")}</>}.
            </p>
            {message && (
              <p className="form-message" role="status">
                {t(message)}
              </p>
            )}
          </section>
          <section className="admin-card">
            <div className="admin-card-heading">
              <div>
                <div className="eyebrow"><T>{"KEEP AN EYE ON"}</T></div>
                <h2><T>{"Stock overview"}</T></h2>
                <p><T>{"Available quantities in your catalog."}</T></p>
              </div>
              <span className="admin-icon">
                <Package size={18} />
              </span>
            </div>
            <div className="admin-list">
              {products.length === 0 && (
                <p><T>{"No products yet. Seed the database to get started."}</T></p>
              )}
              {products.map((p) => (
                <div key={p.id}>
                  <span>
                    <strong>{p.name}</strong>
                    <small>{t(p.category)}</small>
                  </span>
                  <span
                    className={`stock ${p.stock === 0 ? "out" : p.stock <= p.lowStockThreshold ? "low" : "in"}`}
                  >
                    <span />
                    {p.stock} <T>{"in stock"}</T></span>
                </div>
              ))}
            </div>
          </section>
        </div>
        <DiscountManager discount={discount} />
        <section className="admin-card recent-sales">
          <div className="admin-card-heading">
            <div>
              <div className="eyebrow"><T>{"LATEST ACTIVITY"}</T></div>
              <h2><T>{"Recent sales"}</T></h2>
              <p><T>{"Showing recent sales."}</T></p>
              <p>{t("Hidden only in this browser; records are not deleted.")}</p>
            </div>
          </div>
          <div className="admin-list">
            {sales.length === 0 && <p>{t("No sales recorded yet.")}</p>}
            {sales.length > 0 && salesList.visibleCount === 0 && <p>{t("All records are hidden in this browser.")}</p>}
            {salesList.items.map((sale) => (
              <div key={sale.id}>
                <span>
                  <strong>{sale.productName}</strong>
                  <small>
                    {new Intl.DateTimeFormat(language === "am" ? "am-ET" : "en-ET", {
                      timeZone: "Africa/Addis_Ababa",
                      dateStyle: "medium",
                      timeStyle: "short",
                    }).format(new Date(sale.createdAt))}{" "}
                    <T>{"· Qty"}</T>{" "}{sale.quantity} <T>{"· Returned"}</T>{" "}{sale.returnedQuantity}
                  </small>
                </span>
                <strong>{formatPrice(sale.totalCents)}</strong>
                <button className="hide-record" type="button" onClick={() => salesList.hide(sale.id)}>{t("Hide")}</button>
              </div>
            ))}
          </div>
          <ListControls list={salesList} />
        </section>
        <p className="admin-note">
          <T>{"Today's revenue is gross sales; returns are shown separately in reports. Returns record a refund but do not transfer money."}</T></p>
      </main>
    </div>
  );
}
