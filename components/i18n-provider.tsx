"use client";

import { createContext, useContext } from "react";
import type { Locale } from "@/lib/i18n-dict";

type Dict = Record<string, string>;

const I18nContext = createContext<{ locale: Locale; dict: Dict; t: (key: string, vars?: Record<string, string | number>) => string }>({
  locale: "zh",
  dict: {},
  t: (k) => k,
});

export function I18nProvider({ locale, dict, children }: { locale: Locale; dict: Dict; children: React.ReactNode }) {
  const t = (key: string, vars?: Record<string, string | number>) => {
    let s = dict[key] ?? key;
    if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
    return s;
  };
  return <I18nContext.Provider value={{ locale, dict, t }}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  return useContext(I18nContext);
}
