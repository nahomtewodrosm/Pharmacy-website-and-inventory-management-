import { T } from "@/components/language";
import Link from "next/link";
import { TrackOrder } from "@/components/track-order";

export default async function TrackPage({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  const { code } = await searchParams;
  return <main className="admin-login"><Link href="/" className="back-link"><T>{"← Back to shop"}</T></Link><div className="login-card"><div className="eyebrow"><T>{"ORDER TRACKING"}</T></div><h1><T>{"Track your"}</T>{" "}<em><T>{"order."}</T></em></h1><p><T>{"Enter the private tracking code from your confirmation. Keep it safe."}</T></p><TrackOrder initialCode={code || ""} /></div></main>;
}
