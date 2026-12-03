import { T } from "@/components/language";
import Link from "next/link";

export default function PrivacyPage() {
  return <main className="admin-shell"><div className="admin-main policy-page">
    <Link href="/" className="back-link-inline"><T>{"← Back to shop"}</T></Link>
    <section className="admin-card">
      <div className="eyebrow"><T>{"CUSTOMER INFORMATION"}</T></div><h1><T>{"Privacy notice & terms"}</T></h1>
      <p className="notice"><T>{"Draft for the pharmacy operator to review and replace with legally approved terms before collecting real customer information."}</T></p>
      <h2><T>{"Information submitted"}</T></h2><p><T>{"Orders collect your name, phone number, items, delivery address when applicable, notes and payment screenshot. Contact messages collect your name, contact details and message. Please do not include sensitive medical information or prescriptions."}</T></p>
      <h2><T>{"How information is used"}</T></h2><p><T>{"The pharmacy uses submitted information to review payment, manage and fulfill orders, and respond to messages. Administrators can access it through the dashboard. The tracking code grants access to the order status; keep it private."}</T></p>
      <h2><T>{"External services"}</T></h2><p><T>{"This website loads fonts from Google Fonts and may load images from external providers. Those providers may receive technical information such as your IP address when your browser requests their content."}</T></p>
      <h2><T>{"Order terms"}</T></h2><p><T>{"Submitting an order is a request, not a confirmed sale. Payment is made outside this website and reviewed by the pharmacy. Stock is not reserved until approval. Delivery fees, if applicable, are shown at checkout. Prices may change or a discount may expire before submission; review the total before paying."}</T></p>
      <h2><T>{"Questions"}</T></h2><p><T>{"Use the contact form on the storefront to ask about this notice, your order, or your information."}</T></p>
    </section>
  </div></main>;
}
