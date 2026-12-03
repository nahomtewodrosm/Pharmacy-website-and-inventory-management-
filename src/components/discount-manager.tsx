"use client";
import { T, useLanguage } from "@/components/language";


import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Discount } from "@/lib/discount";

export function DiscountManager({ discount }: { discount: Discount | null }) {
  const router = useRouter();
  const { t, language } = useLanguage();
  const [percent, setPercent] = useState("10");
  const [endsAt, setEndsAt] = useState("");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  async function save(data: object) {
    setPending(true); setMessage("");
    try {
      const response = await fetch("/api/admin/discount", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save discount.");
      setMessage("Discount saved."); router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not save discount.");
    } finally { setPending(false); }
  }
  return <section className="admin-card recent-sales" id="discount">
    <div className="eyebrow"><T>{"PROMOTIONS"}</T></div><h2><T>{"Limited-time discount"}</T></h2>
    <p className="admin-note">{discount ? <>{t("Active:")} {discount.percent}% {t("off until")} {new Date(discount.endsAt).toLocaleString(language === "am" ? "am-ET" : "en-ET", { timeZone: "Africa/Addis_Ababa" })} {t("Addis Ababa time.")}</> : t("No active discount.")} <T>{"Applies to product prices, not delivery fees. Sales already submitted keep their agreed prices."}</T></p>
    <form className="sale-form discount-form" onSubmit={(event) => {
      event.preventDefault();
      const date = new Date(endsAt);
      if (!endsAt || Number.isNaN(date.getTime()) || date.getTime() <= Date.now()) { setMessage("Choose a future end time."); return; }
      save({ enabled: true, percent: Number(percent), endsAt: date.toISOString() });
    }}>
      <label htmlFor="discount-percent"><T>{"Discount percentage"}</T></label><input id="discount-percent" type="number" min="1" max="100" step="1" required value={percent} onChange={(e) => setPercent(e.target.value)} />
      <label htmlFor="discount-end"><T>{"End date and time (your device's local time)"}</T></label><input id="discount-end" type="datetime-local" required value={endsAt} onChange={(e) => setEndsAt(e.target.value)} />
      <div className="inbox-actions"><button className="primary-btn" disabled={pending}><T>{"Save discount"}</T></button>{discount && <button className="outline-btn" type="button" disabled={pending} onClick={() => save({ enabled: false })}><T>{"End discount now"}</T></button>}</div>
    </form>
    {message && <p className="form-message" role="status">{t(message)}</p>}
  </section>;
}
