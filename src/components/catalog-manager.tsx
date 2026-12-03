"use client";
import { T, useLanguage } from "@/components/language";


import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { formatPrice } from "@/lib/product";
import type { VatMode } from "@/lib/vat";

export type AdminProduct = {
  id: string;
  name: string;
  category: string;
  description: string;
  priceCents: number;
  deliveryFeeCents: number;
  lowStockThreshold: number;
  prescriptionRequired: boolean;
  active: boolean;
  image: string;
};
export type BatchView = {
  id: string;
  productId: string;
  batchNumber: string;
  expiryDate: string;
  expired: boolean;
  quantity: number;
};
const categories = [
  "Vitamins & supplements",
  "Pain relief",
  "Skin & personal care",
  "First aid",
  "Prescription medicines",
  "Other",
];
const blank: AdminProduct = {
  id: "",
  name: "",
  category: categories[0],
  description: "",
  priceCents: 0,
  deliveryFeeCents: 0,
  lowStockThreshold: 5,
  prescriptionRequired: false,
  active: true,
  image: "vitamin",
};

export function CatalogManager({
  products,
  batches,
  initialVatMode,
}: {
  products: AdminProduct[];
  batches: BatchView[];
  initialVatMode: VatMode;
}) {
  const router = useRouter();
  const { t } = useLanguage();
  const [product, setProduct] = useState<AdminProduct>(blank);
  const [price, setPrice] = useState("0.00");
  const [deliveryFee, setDeliveryFee] = useState("0.00");
  const [batchProduct, setBatchProduct] = useState("");
  const [batchNumber, setBatchNumber] = useState("");
  const [expiryDate, setExpiryDate] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [vatMode, setVatMode] = useState(initialVatMode);
  const [message, setMessage] = useState("");
  const [imageError, setImageError] = useState("");
  const [pending, setPending] = useState(false);

  async function save(url: string, data: object) {
    setPending(true);
    setMessage("");
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save.");
      setMessage("Saved successfully.");
      router.refresh();
      return true;
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not save.");
      return false;
    } finally {
      setPending(false);
    }
  }

  function edit(p: AdminProduct) {
    setProduct(p);
    setPrice((p.priceCents / 100).toFixed(2));
    setDeliveryFee((p.deliveryFeeCents / 100).toFixed(2));
    document
      .getElementById("edit-product")
      ?.scrollIntoView({ behavior: "smooth" });
  }

  function chooseImage(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setImageError("Choose an image file.");
      return;
    }
    if (file.size > 2_000_000) {
      setImageError("Images must be 2 MB or smaller.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setProduct((current) => ({
          ...current,
          image: reader.result as string,
        }));
        setImageError("");
      }
    };
    reader.onerror = () => setImageError("Could not read that image.");
    reader.readAsDataURL(file);
  }

  return (
    <div className="admin-shell">
      <header className="admin-header">
        <Link href="/admin"><T>{"Dashboard"}</T></Link>
        <Link href="/"><T>{"View storefront"}</T></Link>
      </header>
      <main className="admin-main">
        <div className="admin-title">
          <div>
            <T>{"PHARMACY WORKSPACE"}</T><h1>
              <T>{"Catalog &"}</T>{" "}<em><T>{"inventory."}</T></em>
            </h1>
            <p>
              <T>{"Manage products and record dated batches. Only unexpired batch stock can be sold."}</T></p>
          </div>
        </div>
        {message && (
          <p className="form-message" role="status">
            {t(message)}
          </p>
        )}
        <div className="admin-grid">
          <section className="admin-card" id="edit-product">
            <div className="admin-card-heading">
              <div>
                <div className="eyebrow"><T>{"CATALOG"}</T></div>
                <h2>{t(product.id ? "Edit product" : "Add product")}</h2>
                <p><T>{"Products appear in the storefront when active."}</T></p>
              </div>
            </div>
            <form
              className="sale-form"
              onSubmit={async (event) => {
                event.preventDefault();
                if (
                  !/^\d{1,5}(\.\d{1,2})?$/.test(price) ||
                  !/^\d{1,5}(\.\d{1,2})?$/.test(deliveryFee)
                ) {
                  setMessage(
                    "Enter valid ETB amounts with at most two decimal places.",
                  );
                  return;
                }
                const [birr, cents = ""] = price.split(".");
                const priceCents =
                  Number(birr) * 100 + Number(cents.padEnd(2, "0"));
                const [feeBirr, feeCents = ""] = deliveryFee.split(".");
                const deliveryFeeCents =
                  Number(feeBirr) * 100 + Number(feeCents.padEnd(2, "0"));
                if (
                  await save("/api/admin/catalog", {
                    ...product,
                    id: product.id || undefined,
                    priceCents,
                    deliveryFeeCents,
                  })
                ) {
                  setProduct(blank);
                  setPrice("0.00");
                  setDeliveryFee("0.00");
                }
              }}
            >
              <label htmlFor="pname"><T>{"Name"}</T></label>
              <input
                id="pname"
                required
                maxLength={100}
                value={product.name}
                onChange={(e) =>
                  setProduct({ ...product, name: e.target.value })
                }
              />
              <label htmlFor="pcategory"><T>{"Category"}</T></label>
              <select
                id="pcategory"
                value={product.category}
                onChange={(e) =>
                  setProduct({ ...product, category: e.target.value })
                }
              >
                {categories.map((c) => (
                  <option key={c} value={c}>{t(c)}</option>
                ))}
              </select>
              <label htmlFor="pdescription"><T>{"Description"}</T></label>
              <input
                id="pdescription"
                maxLength={250}
                value={product.description}
                onChange={(e) =>
                  setProduct({ ...product, description: e.target.value })
                }
              />
              <label htmlFor="pprice"><T>{"Entered price (ETB)"}</T></label>
              <input
                id="pprice"
                inputMode="decimal"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                required
              />
              <label htmlFor="delivery-fee">
                <T>{"Delivery fee per unit (ETB, optional)"}</T></label>
              <input
                id="delivery-fee"
                inputMode="decimal"
                value={deliveryFee}
                onChange={(e) => setDeliveryFee(e.target.value)}
                required
              />
              <label htmlFor="pthreshold"><T>{"Low-stock threshold"}</T></label>
              <input
                id="pthreshold"
                type="number"
                min="0"
                max="100000"
                required
                value={product.lowStockThreshold}
                onChange={(e) =>
                  setProduct({
                    ...product,
                    lowStockThreshold: Number(e.target.value),
                  })
                }
              />
              <label htmlFor="pimage"><T>{"Image URL or built-in illustration"}</T></label>
              <input
                id="pimage"
                value={product.image}
                onChange={(e) => {
                  setProduct({ ...product, image: e.target.value });
                  setImageError("");
                }}
                placeholder="https://... or vitamin"
              />
              <label htmlFor="pimage-file">
                <T>{"Upload a local image"}</T>{" "}
                <span className="field-hint"><T>{"(max 2 MB)"}</T></span>
              </label>
              <input
                id="pimage-file"
                type="file"
                accept="image/*"
                onChange={(e) => chooseImage(e.target.files?.[0])}
              />
              {imageError && (
                <p className="form-message" role="alert">
                  {t(imageError)}
                </p>
              )}
              {/^data:image\/|^https?:\/\//i.test(product.image) && (
                <img
                  className="catalog-image-preview"
                  src={product.image}
                  alt={t("Product preview")}
                />
              )}
              <label className="check-label">
                <input
                  type="checkbox"
                  checked={product.prescriptionRequired}
                  onChange={(e) =>
                    setProduct({
                      ...product,
                      prescriptionRequired: e.target.checked,
                    })
                  }
                />{" "}
                <T>{"Requires a prescription"}</T></label>
              <label className="check-label">
                <input
                  type="checkbox"
                  checked={product.active}
                  onChange={(e) =>
                    setProduct({ ...product, active: e.target.checked })
                  }
                />{" "}
                <T>{"Published"}</T></label>
              <button
                className="primary-btn full"
                disabled={pending}
                aria-busy={pending}
              >
                {t(pending ? "Saving product..." : "Save product")}
              </button>
              {product.id && (
                <button
                  className="outline-btn"
                  type="button"
                  onClick={() => {
                    setProduct(blank);
                    setPrice("0.00");
                    setDeliveryFee("0.00");
                  }}
                >
                  <T>{"Cancel editing"}</T></button>
              )}
            </form>
          </section>
          <div>
            <section className="admin-card">
              <div className="eyebrow"><T>{"INVENTORY"}</T></div>
              <h2><T>{"Add a batch"}</T></h2>
              <p className="admin-note">
                <T>{"Enter the actual expiry date and batch number. Sales use the earliest-expiring available batch first."}</T></p>
              <form
                className="sale-form"
                onSubmit={async (event) => {
                  event.preventDefault();
                  if (
                    await save("/api/admin/batches", {
                      productId: batchProduct,
                      batchNumber,
                      expiryDate,
                      quantity,
                    })
                  ) {
                    setBatchNumber("");
                    setExpiryDate("");
                    setQuantity(1);
                  }
                }}
              >
                <label htmlFor="batch-product"><T>{"Product"}</T></label>
                <select
                  id="batch-product"
                  required
                  value={batchProduct}
                  onChange={(e) => setBatchProduct(e.target.value)}
                >
                  <option value=""><T>{"Select a product"}</T></option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                      {p.active ? "" : ` (${t("Unpublished")})`}
                    </option>
                  ))}
                </select>
                <label htmlFor="batch-number"><T>{"Batch number"}</T></label>
                <input
                  id="batch-number"
                  maxLength={100}
                  required
                  value={batchNumber}
                  onChange={(e) => setBatchNumber(e.target.value)}
                />
                <label htmlFor="expiry"><T>{"Expiry date"}</T></label>
                <input
                  id="expiry"
                  type="date"
                  required
                  value={expiryDate}
                  onChange={(e) => setExpiryDate(e.target.value)}
                />
                <label htmlFor="batch-quantity"><T>{"Quantity received"}</T></label>
                <input
                  id="batch-quantity"
                  type="number"
                  min="1"
                  max="100000"
                  required
                  value={quantity}
                  onChange={(e) => setQuantity(Number(e.target.value))}
                />
                <button
                  className="primary-btn full"
                  disabled={pending}
                  aria-busy={pending}
                >
                  {t(pending ? "Adding batch..." : "Add batch")}
                </button>
              </form>
            </section>
            <section className="admin-card recent-sales">
              <div className="eyebrow"><T>{"PRICING"}</T></div>
              <h2><T>{"VAT settings"}</T></h2>
              <p className="admin-note">
                <T>{"OTC items use 15% VAT. Prescription items are exempt. Existing sale amounts remain unchanged. Changing this setting changes the displayed selling prices for all OTC items."}</T></p>
              <form
                className="sale-form"
                onSubmit={async (e) => {
                  e.preventDefault();
                  await save("/api/admin/settings", { vatMode });
                }}
              >
                <label htmlFor="vat-mode"><T>{"Entered OTC prices"}</T></label>
                <select
                  id="vat-mode"
                  value={vatMode}
                  onChange={(e) => setVatMode(e.target.value as VatMode)}
                >
                  <option value="inclusive"><T>{"Include VAT"}</T></option>
                  <option value="exclusive"><T>{"Exclude VAT (add at sale)"}</T></option>
                </select>
                <button
                  className="primary-btn full"
                  disabled={pending}
                  aria-busy={pending}
                >
                  {t(pending ? "Saving settings..." : "Save VAT setting")}
                </button>
              </form>
            </section>
          </div>
        </div>
        <section className="admin-card recent-sales">
          <div className="eyebrow"><T>{"CATALOG"}</T></div>
          <h2><T>{"All products"}</T></h2>
          <div className="admin-list">
            {products.length === 0 && <p><T>{"No products added yet."}</T></p>}
            {products.map((p) => (
              <div key={p.id}>
                <span>
                  <strong>
                    {p.name} {p.active ? "" : `· ${t("Unpublished")}`}
                  </strong>
                  <small>
                    {t(p.category)} <T>{"· Entered"}</T>{" "}{formatPrice(p.priceCents)} ·{" "}
                    {t(p.prescriptionRequired ? "Prescription" : "OTC")}
                  </small>
                </span>
                <button className="outline-btn" onClick={() => edit(p)}>
                  <T>{"Edit"}</T></button>
              </div>
            ))}
          </div>
        </section>
        <section className="admin-card recent-sales">
          <div className="eyebrow"><T>{"INVENTORY"}</T></div>
          <h2><T>{"Batches"}</T></h2>
          <div className="admin-list">
            {batches.length === 0 && (
              <p>
                <T>{"No batches recorded yet. Legacy stock is not available for sale until entered as a batch."}</T></p>
            )}
            {batches.map((b) => (
              <div key={b.id}>
                <span>
                  <strong>
                    {products.find((p) => p.id === b.productId)?.name ||
                      t("Unknown product")}{" "}
                    · {b.batchNumber}
                  </strong>
                  <small>
                    <T>{"Expires"}</T>{" "}{b.expiryDate} {b.expired ? `· ${t("Expired")}` : ""}
                  </small>
                </span>
                <strong>{b.quantity} <T>{"remaining"}</T></strong>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
