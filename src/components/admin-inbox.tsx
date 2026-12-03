"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { formatPrice } from "@/lib/product";
import { useLanguage } from "@/components/language";
import { ListControls, usePagedList } from "@/components/paged-list";

type Order = {
  id: string; customerName: string; phone: string; fulfillment: string; address: string; notes: string;
  totalCents: number; deliveryFeeCents: number; status: string; createdAt: string; hasProof: boolean;
  items: { name: string; quantity: number }[];
};
type Message = { id: string; name: string; contact: string; message: string; createdAt: string };
type Accounts = { cbe: string; telebirr: string };

export function AdminInbox({ orders, messages, accounts }: { orders: Order[]; messages: Message[]; accounts: Accounts }) {
  const router = useRouter();
  const { t, language } = useLanguage();
  const orderList = usePagedList("orders", orders);
  const messageList = usePagedList("messages", messages);
  const [cbe, setCbe] = useState(accounts.cbe);
  const [telebirr, setTelebirr] = useState(accounts.telebirr);
  const [notice, setNotice] = useState("");
  const [pending, setPending] = useState(false);
  async function send(url: string, data: object) {
    setPending(true); setNotice("");
    try {
      const response = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save.");
      setNotice("Saved successfully.");
      router.refresh();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not save.");
    } finally { setPending(false); }
  }
  const date = (value: string) => new Date(value).toLocaleString(language === "am" ? "am-ET" : "en-ET", { timeZone: "Africa/Addis_Ababa" });
  return <div className="admin-shell"><main className="admin-main inbox">
    {notice && <p className="form-message" role="status">{t(notice)}</p>}
    <section className="admin-card" id="orders">
      <div className="eyebrow">{t("CUSTOMER CHECKOUT")}</div><h2>{t("Orders")}</h2>
      <p className="admin-note">{t("Review payment before approving. Stock is deducted on approval; pending orders do not reserve stock.")}</p>
      <p className="admin-note">{t("Hidden only in this browser; records are not deleted.")}</p>
      {orders.length === 0 && <p className="admin-note">{t("No orders yet.")}</p>}
      {orders.length > 0 && orderList.visibleCount === 0 && <p className="admin-note">{t("All records are hidden in this browser.")}</p>}
      <div className="order-list">{orderList.items.map((order) => <article className="order-card" key={order.id}>
        <div className="order-card-head"><div><span className="order-label">{t("Customer")}</span><h3>{order.customerName}</h3><a href={`tel:${order.phone.replace(/[^+\d]/g, "")}`}>{order.phone}</a></div><div className="order-meta"><span className={`order-badge status-${order.status}`}>{t(order.status)}</span><time dateTime={order.createdAt}>{date(order.createdAt)}</time><span>{t(order.fulfillment === "delivery" ? "Delivery" : "Pickup")}</span></div></div>
        <div className="order-details"><div><span className="order-label">{t("Items")}</span><ul>{order.items.map((item, index) => <li key={`${item.name}-${index}`}><span>{item.name}</span><strong>× {item.quantity}</strong></li>)}</ul></div><div className="order-totals"><span>{t("Delivery fee")} <strong>{formatPrice(order.deliveryFeeCents)}</strong></span><span>{t("Total")} <strong>{formatPrice(order.totalCents)}</strong></span></div></div>
        {order.address && <p><strong>{t("Address")}:</strong> {order.address}</p>}{order.notes && <p className="message-text"><strong>{t("Notes")}:</strong> {order.notes}</p>}
        {order.hasProof ? <a className="proof-link" href={`/api/admin/proof?id=${order.id}`} target="_blank" rel="noreferrer">{t("View payment screenshot")}</a> : <p>{t("No payment screenshot provided.")}</p>}
        <div className="order-actions">
          {(order.status === "pending" || order.status === "reserved") && <><button className="primary-btn" disabled={pending} onClick={() => send("/api/admin/orders", { id: order.id, status: "approved" })}>{t("Approve")}</button><button className="outline-btn" disabled={pending} onClick={() => send("/api/admin/orders", { id: order.id, status: "declined" })}>{t("Decline")}</button></>}
          {order.status === "approved" && <button className="outline-btn" disabled={pending} onClick={() => send("/api/admin/orders", { id: order.id, status: "ready" })}>{t("Mark ready")}</button>}
          {(order.status === "approved" || order.status === "ready") && order.fulfillment === "delivery" && <button className="outline-btn" disabled={pending} onClick={() => send("/api/admin/orders", { id: order.id, status: "on_the_way" })}>{t("Out for delivery")}</button>}
          <button className="hide-record" type="button" onClick={() => orderList.hide(order.id)}>{t("Hide")}</button>
        </div>
      </article>)}</div>
      <ListControls list={orderList} />
    </section>
    <section className="admin-card recent-sales" id="messages"><div className="eyebrow">{t("CUSTOMER CONTACT")}</div><h2>{t("Contact me messages")}</h2>
      <p className="admin-note">{t("Hidden only in this browser; records are not deleted.")}</p>
      {messages.length === 0 && <p className="admin-note">{t("No messages yet.")}</p>}
      {messages.length > 0 && messageList.visibleCount === 0 && <p className="admin-note">{t("All records are hidden in this browser.")}</p>}
      {messageList.items.map((message) => <article className="inbox-entry" key={message.id}><div className="order-card-head"><div><h3>{message.name}</h3><p>{message.contact}</p></div><time dateTime={message.createdAt}>{date(message.createdAt)}</time></div><p className="message-text">{message.message}</p><button className="hide-record" type="button" onClick={() => messageList.hide(message.id)}>{t("Hide")}</button></article>)}
      <ListControls list={messageList} />
    </section>
    <section className="admin-card recent-sales" id="accounts"><div className="eyebrow">{t("PAYMENT")}</div><h2>{t("Manage accounts")}</h2><p className="admin-note">{t("These details are shown publicly in the shopping bag.")}</p><form className="sale-form" onSubmit={(event) => { event.preventDefault(); send("/api/admin/accounts", { cbe, telebirr }); }}><label htmlFor="cbe">{t("CBE account name and number")}</label><input id="cbe" maxLength={200} value={cbe} onChange={(e) => setCbe(e.target.value)} /><label htmlFor="telebirr">{t("Telebirr account name and phone number")}</label><input id="telebirr" maxLength={200} value={telebirr} onChange={(e) => setTelebirr(e.target.value)} /><button className="primary-btn" disabled={pending}>{t("Save accounts")}</button></form></section>
  </main></div>;
}
