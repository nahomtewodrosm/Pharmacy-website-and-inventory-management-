import { T } from "@/components/language";
import Link from "next/link";
import { ArrowRight, Check, Leaf, PackageCheck, Sparkles } from "lucide-react";

export default async function ThankYouPage({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  const { code } = await searchParams;
  return (
    <main className="thank-you-page">
      <div className="thank-you-glow" />
      <div className="thank-you-card">
        <Link href="/" className="brand thank-you-brand"><span className="brand-mark"><Leaf size={22} /></span><span><T>{"Pharmacy"}</T><small><T>{"CARE, CLOSE TO HOME"}</T></small></span></Link>
        <div className="thank-you-icon"><Check size={30} /></div>
        <div className="eyebrow"><span className="eyebrow-dot" /> <T>{"ORDER RECEIVED"}</T><Sparkles size={13} /></div>
        <h1><T>{"Thank you for"}</T><br /><em><T>{"choosing care."}</T></em></h1>
        <p className="thank-you-copy"><T>{"Your order is awaiting review. Stock is not reserved until approval. Save your private tracking code to check its status later."}</T></p>
        <div className="thank-you-detail"><PackageCheck size={19} /><span><strong><T>{"Tracking code"}</T></strong><small>{code || <T>{"No tracking code provided."}</T>}</small></span></div>
        <Link href={code ? `/track?code=${encodeURIComponent(code)}` : "/track"} className="primary-btn"><T>{"Track order"}</T><ArrowRight size={17} /></Link>
        <Link href="/#shop" className="primary-btn"><T>{"Shop more essentials"}</T><ArrowRight size={17} /></Link>
        <Link href="/" className="thank-you-back"><T>{"Return to the homepage"}</T></Link>
      </div>
    </main>
  );
}
