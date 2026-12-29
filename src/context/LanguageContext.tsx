import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';

export type AppLanguage = 'fr' | 'en';

interface LanguageContextValue {
  lang: AppLanguage;
  setLang: (next: AppLanguage) => void;
  toggleLang: () => void;
  t: (fr: string, en: string) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

const STORAGE_KEY = 'tcf_ui_lang';

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<AppLanguage>(() => {
    if (typeof window === 'undefined') return 'fr';
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      return saved === 'en' ? 'en' : 'fr';
    } catch {
      return 'fr';
    }
  });

  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      window.localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // Ignore storage access errors in restricted iframes.
    }
  }, [lang]);

  const value = useMemo<LanguageContextValue>(
    () => ({
      lang,
      setLang: setLangState,
      toggleLang: () => setLangState((prev) => (prev === 'fr' ? 'en' : 'fr')),
      t: (fr: string, en: string) => (lang === 'fr' ? fr : en),
    }),
    [lang]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used inside LanguageProvider');
  }
  return ctx;
}

export function LanguageSwitcher({
  variant = 'light',
  className = '',
}: {
  variant?: 'light' | 'dark' | 'blueBar';
  className?: string;
}) {
  const { lang, setLang } = useLanguage();

  const wrapperClass =
    variant === 'blueBar'
      ? 'inline-flex items-center rounded border border-white/25 bg-white/10 p-0.5 text-[10px] font-semibold'
      : variant === 'dark'
        ? 'inline-flex items-center rounded-md border border-[#1A3056] bg-[#112240] p-0.5 text-[11px] font-semibold'
        : 'inline-flex items-center rounded-md border border-[#CBD3E1] bg-[#F8FAFD] p-0.5 text-[11px] font-semibold';

  const activeClass =
    variant === 'blueBar'
      ? 'bg-white text-[#1D56EB]'
      : variant === 'dark'
        ? 'bg-[#2563EB] text-white'
        : 'bg-[#1D56EB] text-white';

  const inactiveClass =
    variant === 'blueBar'
      ? 'text-blue-100 hover:text-white'
      : variant === 'dark'
        ? 'text-slate-300 hover:text-white'
        : 'text-[#475569] hover:text-[#0B162C]';

  return (
    <div
      role="group"
      aria-label={lang === 'fr' ? 'Choix de la langue' : 'Language selector'}
      className={`${wrapperClass} ${className}`}
    >
      <button
        type="button"
        onClick={() => setLang('fr')}
        aria-pressed={lang === 'fr'}
        className={`rounded px-1.5 py-0.5 transition-colors cursor-pointer whitespace-nowrap ${
          lang === 'fr' ? activeClass : inactiveClass
        }`}
      >
        FR
      </button>
      <button
        type="button"
        onClick={() => setLang('en')}
        aria-pressed={lang === 'en'}
        className={`rounded px-1.5 py-0.5 transition-colors cursor-pointer whitespace-nowrap ${
          lang === 'en' ? activeClass : inactiveClass
        }`}
      >
        EN
      </button>
    </div>
  );
}
