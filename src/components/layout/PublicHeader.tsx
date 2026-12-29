import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Menu,
  X,
  PenLine,
  Mic,
  BookOpen,
  Headphones,
  User,
  Award,
  Info,
  Sparkles,
  FileText,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { LanguageSwitcher, useLanguage } from '../../context/LanguageContext';

export function PublicHeader() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [mobileOpen, setMobileOpen] = useState(false);

  const mainNav = [
    { label: t('Expression écrite', 'Writing (EE)'), to: '/modules/ee', icon: PenLine, iconColor: 'text-[#2563EB]' },
    { label: t('Expression orale', 'Speaking (EO)'), to: '/modules/eo', icon: Mic, iconColor: 'text-[#059669]' },
    { label: t('Compréhension écrite', 'Reading (CE)'), to: '/modules/ce', icon: BookOpen, iconColor: 'text-[#7C3AED]' },
    { label: t('Compréhension orale', 'Listening (CO)'), to: '/modules/co', icon: Headphones, iconColor: 'text-[#DC2626]' },
  ];

  const quickShortcuts = [
    { label: t('Résultats', 'Results'), to: '/app/results', icon: Award, bg: 'bg-[#EFF6FF] text-[#2563EB]' },
    { label: t('Infos', 'Info'), to: '/#nclc-calculator', icon: Info, bg: 'bg-[#EEF2FF] text-[#4F46E5]' },
    { label: t('Nouveautés', 'New'), to: '/#nouveautes', icon: Sparkles, bg: 'bg-[#FFFBEB] text-[#D97706]' },
    { label: 'CO', to: '/modules/co', icon: Headphones, bg: 'bg-[#FEF2F2] text-[#DC2626]' },
    { label: 'CE', to: '/modules/ce', icon: BookOpen, bg: 'bg-[#F5F3FF] text-[#7C3AED]' },
    { label: 'EO', to: '/modules/eo', icon: Mic, bg: 'bg-[#ECFDF5] text-[#059669]' },
    { label: 'EE', to: '/modules/ee', icon: FileText, bg: 'bg-[#EFF6FF] text-[#1D4ED8]' },
  ];

  return (
    <header className="w-full bg-white">
      {/* Top royal-blue welcome bar */}
      <div className="bg-[#1D56EB] text-white">
        <div className="mx-auto flex h-9 max-w-7xl items-center justify-between gap-3 px-4 text-[11px] sm:px-6 lg:px-8">
          <span className="truncate font-medium">
            {t('Bienvenue sur la plateforme TCF Canada Pro', 'Welcome to TCF Canada Pro')}
          </span>
          <div className="flex items-center gap-4 shrink-0">
            <div className="hidden sm:flex items-center gap-5 font-medium tracking-wide uppercase">
              <a href="/#epreuves" className="hover:text-blue-100 transition-colors whitespace-nowrap">
                {t('Modules', 'Modules')}
              </a>
              <a href="/#offres" className="hover:text-blue-100 transition-colors whitespace-nowrap">
                {t('Tarifs', 'Pricing')}
              </a>
              <a href="/#nclc-calculator" className="hover:text-blue-100 transition-colors whitespace-nowrap">
                NCLC
              </a>
              <Link
                to={user ? '/app' : '/register'}
                className="hover:text-blue-100 transition-colors whitespace-nowrap"
              >
                {user ? t('Tableau de bord', 'Dashboard') : t('S’inscrire', 'Sign up')}
              </Link>
            </div>
            <LanguageSwitcher variant="blueBar" />
          </div>
        </div>
      </div>

      {/* Main white sticky navigation bar */}
      <div className="sticky top-0 z-40 border-b border-[#E2E7F0] bg-white">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-6 px-4 sm:px-6 lg:px-8">
          <Link
            to="/"
            className="font-display text-base sm:text-lg font-bold tracking-tight text-[#0B162C] whitespace-nowrap shrink-0"
          >
            TCF Canada Pro
          </Link>

          <nav
            aria-label={t('Navigation des modules', 'Modules navigation')}
            className="hidden lg:flex items-center gap-5 text-[13px] font-medium text-[#334155]"
          >
            {mainNav.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className="inline-flex items-center gap-1.5 hover:text-[#1D56EB] transition-colors whitespace-nowrap shrink-0"
                >
                  <Icon className={`w-3.5 h-3.5 ${item.iconColor}`} aria-hidden="true" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <Link
              to={user ? '/app' : '/login'}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-[#CBD3E1] bg-white px-4 py-1.5 text-[13px] font-medium text-[#0B162C] hover:border-[#1D56EB] hover:text-[#1D56EB] transition-colors whitespace-nowrap"
            >
              <User className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{user ? t('Mon compte', 'My Account') : t('Connexion', 'Sign in')}</span>
            </Link>
            <button
              type="button"
              onClick={() => setMobileOpen((open) => !open)}
              aria-label={
                mobileOpen
                  ? t('Fermer le menu', 'Close menu')
                  : t('Ouvrir le menu', 'Open menu')
              }
              className="inline-flex lg:hidden h-9 w-9 items-center justify-center rounded-lg border border-[#E2E7F0] text-[#0B162C]"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile menu */}
        {mobileOpen ? (
          <div className="border-t border-[#E2E7F0] bg-white px-4 py-4 lg:hidden">
            <nav className="flex flex-col gap-1">
              {mainNav.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center gap-2.5 rounded-md px-3 py-2.5 text-sm font-medium text-[#334155] hover:bg-[#F4F6FA]"
                  >
                    <Icon className={`w-4 h-4 ${item.iconColor}`} aria-hidden="true" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
              <div className="mt-2 pt-2 border-t border-[#EEF2F7] grid grid-cols-3 gap-2 text-center text-xs font-medium text-[#475569]">
                <a
                  href="/#epreuves"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-md py-2 hover:bg-[#F4F6FA]"
                >
                  {t('Modules', 'Modules')}
                </a>
                <a
                  href="/#offres"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-md py-2 hover:bg-[#F4F6FA]"
                >
                  {t('Tarifs', 'Pricing')}
                </a>
                <a
                  href="/#nclc-calculator"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-md py-2 hover:bg-[#F4F6FA]"
                >
                  NCLC
                </a>
              </div>
              <div className="mt-3 pt-3 border-t border-[#E2E7F0] flex flex-col gap-2">
                <Link
                  to={user ? '/app' : '/login'}
                  onClick={() => setMobileOpen(false)}
                  className="inline-flex items-center justify-center rounded-lg bg-[#1D56EB] px-4 py-2.5 text-sm font-medium text-white"
                >
                  {user ? t('Mon compte', 'My Account') : t('Connexion', 'Sign in')}
                </Link>
                {!user ? (
                  <Link
                    to="/register"
                    onClick={() => setMobileOpen(false)}
                    className="inline-flex items-center justify-center rounded-lg border border-[#CBD3E1] px-4 py-2.5 text-sm font-medium text-[#0B162C]"
                  >
                    {t('Créer un compte', 'Create account')}
                  </Link>
                ) : null}
              </div>
            </nav>
          </div>
        ) : null}
      </div>

      {/* Centered circular shortcut strip (exact visual rhythm from video) */}
      <div className="border-b border-[#EEF2F7] bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 overflow-x-auto px-4 py-3.5 sm:justify-center sm:gap-7">
          {quickShortcuts.map((shortcut) => {
            const Icon = shortcut.icon;
            const content = (
              <>
                <span
                  className={`flex h-9 w-9 items-center justify-center rounded-full border border-[#E2E7F0] ${shortcut.bg} transition-transform group-hover:scale-105`}
                >
                  <Icon className="w-4 h-4" aria-hidden="true" />
                </span>
                <span className="mt-1.5 text-[11px] font-medium text-[#475569] group-hover:text-[#0B162C] whitespace-nowrap">
                  {shortcut.label}
                </span>
              </>
            );
            return shortcut.to.startsWith('/#') ? (
              <a
                key={shortcut.label}
                href={shortcut.to}
                className="group flex flex-col items-center shrink-0"
              >
                {content}
              </a>
            ) : (
              <Link
                key={shortcut.label}
                to={shortcut.to}
                className="group flex flex-col items-center shrink-0"
              >
                {content}
              </Link>
            );
          })}
        </div>
      </div>
    </header>
  );
}
