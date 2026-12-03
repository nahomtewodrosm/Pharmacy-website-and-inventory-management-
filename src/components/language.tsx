"use client";

import { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { amharic } from "@/lib/amharic";

type Language = "en" | "am";
type LanguageContext = { language: Language; t: (text: string) => string };
const Context = createContext<LanguageContext>({ language: "en", t: (text) => text });

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [temporaryLanguage, setTemporaryLanguage] = useState<Language | null>(null);
  const stored = useSyncExternalStore((callback) => {
    window.addEventListener("storage", callback);
    window.addEventListener("pharmacy-language-changed", callback);
    return () => { window.removeEventListener("storage", callback); window.removeEventListener("pharmacy-language-changed", callback); };
  }, () => {
    try { return localStorage.getItem("pharmacy-language") === "am" ? "am" : "en"; } catch { return "unavailable"; }
  }, () => "en");
  const language: Language = temporaryLanguage ?? (stored === "am" ? "am" : "en");
  const storageError = stored === "unavailable" || temporaryLanguage !== null;
  useEffect(() => { document.documentElement.lang = language; }, [language]);
  function changeLanguage(next: Language) {
    try { localStorage.setItem("pharmacy-language", next); setTemporaryLanguage(null); window.dispatchEvent(new Event("pharmacy-language-changed")); }
    catch { setTemporaryLanguage(next); }
  }
  const t = (text: string) => language === "am" ? amharic[text] || text : text;
  return <Context.Provider value={{ language, t }}>
    <div className="language-control">
      <label htmlFor="site-language">{language === "am" ? "ቋንቋ" : "Language"}</label>
      <select id="site-language" value={language} onChange={(event) => changeLanguage(event.target.value === "am" ? "am" : "en")}><option value="en">English</option><option value="am">አማርኛ</option></select>
      {storageError && <span role="status">{language === "am" ? "የቋንቋ ምርጫውን ማስቀመጥ አልተቻለም።" : "Language preference could not be saved."}</span>}
    </div>
    {children}
  </Context.Provider>;
}

export function useLanguage() { return useContext(Context); }
export function T({ children }: { children: string }) {
  const { t } = useLanguage();
  return <>{t(children)}</>;
}
