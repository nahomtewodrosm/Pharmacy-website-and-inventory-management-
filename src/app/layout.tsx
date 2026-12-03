import type { Metadata } from "next";
import "./globals.css";
import { LanguageProvider } from "@/components/language";

export const metadata: Metadata = {
  title: "Pharmacy | Care for your everyday",
  description: "Thoughtful care, closer to home.",
  icons: { icon: "/icon.svg" },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body><LanguageProvider>{children}</LanguageProvider></body>
    </html>
  );
}
