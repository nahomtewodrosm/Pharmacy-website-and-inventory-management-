"use client";
import { T, useLanguage } from "@/components/language";

import { useState } from "react";

export function TrackOrder({ initialCode }: { initialCode: string }) {
  const { t } = useLanguage();
  const [code, setCode] = useState(initialCode);
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState("");
  const [pending, setPending] = useState(false);
  return <form onSubmit={async (event) => {
    event.preventDefault(); setPending(true); setMessage(""); setStatus("");
    try {
      const response = await fetch("/api/track", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: code.trim() }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not check your order.");
      const labels: Record<string, string> = { pending: "Pending review", reserved: "Pending review (stock reserved)", approved: "Approved", declined: "Declined", ready: "Ready", on_the_way: "On the way" };
      setStatus(labels[result.status] || "Unknown");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not check your order."); }
    finally { setPending(false); }
  }}><label htmlFor="tracking-code"><T>{"Tracking code"}</T></label><input id="tracking-code" value={code} onChange={(e) => setCode(e.target.value)} required autoComplete="off" /><button className="primary-btn full" disabled={pending}>{t(pending ? "Checking..." : "Check status")}</button>{status && <p className="form-message" role="status">{t("Status:")} {t(status)}</p>}{message && <p className="form-message" role="alert">{t(message)}</p>}</form>;
}
