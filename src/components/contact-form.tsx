"use client";
import { T, useLanguage } from "@/components/language";


import { useState } from "react";

export function ContactForm({ demo }: { demo: boolean }) {
  const { t } = useLanguage();
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [message, setMessage] = useState("");
  const [notice, setNotice] = useState("");
  const [pending, setPending] = useState(false);
  const [policyAccepted, setPolicyAccepted] = useState(false);
  return (
    <form
      className="checkout-form contact-form"
      onSubmit={async (event) => {
        event.preventDefault();
        setPending(true);
        setNotice("");
        try {
          const response = await fetch("/api/contact", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name, contact, message, policyAccepted }),
          });
          const result = await response.json();
          if (!response.ok)
            throw new Error(result.error || "Could not send your message.");
          setName("");
          setContact("");
          setMessage("");
          setPolicyAccepted(false);
          setNotice("Message received. We'll contact you later.");
        } catch (error) {
          setNotice(
            error instanceof Error
              ? error.message
              : "Could not send your message.",
          );
        } finally {
          setPending(false);
        }
      }}
    >
      <label htmlFor="contact-name"><T>{"Name"}</T></label>
      <input
        id="contact-name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        required
        maxLength={100}
      />
      <label htmlFor="contact-details"><T>{"Phone or email"}</T></label>
      <input
        id="contact-details"
        value={contact}
        onChange={(e) => setContact(e.target.value)}
        required
        minLength={3}
        maxLength={150}
      />
      <label htmlFor="contact-message"><T>{"How can we help?"}</T></label>
      <textarea
        id="contact-message"
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        required
        maxLength={2000}
      />
      <p><T>{"Please avoid sharing sensitive medical information here."}</T></p>
      <label className="agreement"><input type="checkbox" required checked={policyAccepted} onChange={(e) => setPolicyAccepted(e.target.checked)} /> <span><T>{"I agree to the"}</T>{" "}<a href="/privacy" target="_blank" rel="noreferrer"><T>{"privacy notice and terms"}</T></a>.</span></label>
      <button className="primary-btn" disabled={pending || demo}>
        {t(demo
          ? "Contact unavailable in demo"
          : pending
            ? "Sending..."
            : "Send message")}
      </button>
      {notice && (
        <p role="status" className="form-message">
          {t(notice)}
        </p>
      )}
    </form>
  );
}
