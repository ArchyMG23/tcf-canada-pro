import { useState, type ReactNode } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Headphones,
  BookOpen,
  Mic,
  PenLine,
  CreditCard,
  Award,
  Laptop,
  Shield,
  Users,
  FolderKanban,
  FileUp,
  CheckSquare,
  ClipboardList,
  LogOut,
  Menu,
  X,
  ArrowLeft,
  Crown,
  ShieldCheck,
  Settings,
  ScrollText,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { LanguageSwitcher, useLanguage } from '../../context/LanguageContext';
import { IntegrationNotice } from '../shared/IntegrationNotice';

interface NavEntry {
  to: string;
  labelFr: string;
  labelEn: string;
  icon: typeof LayoutDashboard;
  end?: boolean;
}

const CANDIDATE_NAV: NavEntry[] = [
  { to: '/app', labelFr: 'Tableau de bord', labelEn: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/app/subscriptions', labelFr: 'Abonnements', labelEn: 'Subscriptions', icon: CreditCard },
  { to: '/app/results', labelFr: 'Résultats', labelEn: 'Results History', icon: Award },
  { to: '/app/recordings', labelFr: 'Enregistrements', labelEn: 'Oral Recordings', icon: Mic },
  { to: '/app/profile', labelFr: 'Profil et appareils', labelEn: 'Profile & Devices', icon: Laptop },
];

const MODULE_NAV: NavEntry[] = [
  { to: '/modules/co', labelFr: 'CO · Compréhension orale', labelEn: 'CO · Listening', icon: Headphones },
  { to: '/modules/ce', labelFr: 'CE · Compréhension écrite', labelEn: 'CE · Reading', icon: BookOpen },
  { to: '/modules/eo', labelFr: 'EO · Expression orale', labelEn: 'EO · Speaking', icon: Mic },
  { to: '/modules/ee', labelFr: 'EE · Expression écrite', labelEn: 'EE · Writing', icon: PenLine },
];

const ADMIN_NAV: NavEntry[] = [
  { to: '/admin', labelFr: 'Vue d’ensemble', labelEn: 'Overview', icon: Shield, end: true },
  { to: '/admin/candidates', labelFr: 'Candidats', labelEn: 'Candidates', icon: Users },
  { to: '/admin/subscriptions', labelFr: 'Abonnements', labelEn: 'Subscriptions', icon: CreditCard },
  { to: '/admin/content', labelFr: 'Séries et exercices', labelEn: 'Series & Exercises', icon: FolderKanban },
  { to: '/admin/media', labelFr: 'Médiathèque', labelEn: 'Media Library', icon: FileUp },
  { to: '/admin/corrections', labelFr: 'Corrections', labelEn: 'Corrections', icon: CheckSquare },
  { to: '/admin/sessions', labelFr: 'Sessions et résultats', labelEn: 'Sessions & Results', icon: ClipboardList },
];

const SUPER_ADMIN_NAV: NavEntry[] = [
  { to: '/super-admin', labelFr: 'Tableau Fondateur', labelEn: 'Founder Dashboard', icon: Crown, end: true },
  { to: '/super-admin/administrators', labelFr: 'Administrateurs', labelEn: 'Administrators', icon: ShieldCheck },
  { to: '/super-admin/settings', labelFr: 'Site et paramètres', labelEn: 'Site & Settings', icon: Settings },
  { to: '/super-admin/logs', labelFr: 'Sécurité et journaux', labelEn: 'Security & Logs', icon: ScrollText },
];

interface AppShellProps {
  variant: 'candidate' | 'admin';
  sectionTitle: string;
  breadcrumb: string;
  action?: ReactNode;
  children: ReactNode;
}

export function AppShell({ variant, sectionTitle, breadcrumb, action, children }: AppShellProps) {
  const { user, profile, isConfigured, isAdmin, isSuperAdmin, isFounder, signOut } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  async function handleSignOut() {
    await signOut();
    navigate('/login');
  }

  function renderNavLink(item: NavEntry) {
    const Icon = item.icon;
    return (
      <NavLink
        key={item.to}
        to={item.to}
        end={item.end}
        onClick={() => setSidebarOpen(false)}
        className={({ isActive }) =>
          `flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
            isActive
              ? 'bg-[#1D56EB] text-white'
              : 'text-slate-300 hover:bg-[#112240] hover:text-white'
          }`
        }
      >
        <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span className="truncate">{t(item.labelFr, item.labelEn)}</span>
      </NavLink>
    );
  }

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#0B162C] text-slate-100">
      <div className="flex h-16 items-center justify-between border-b border-[#1A3056] px-5">
        <Link
          to="/"
          className="font-display text-base font-bold tracking-tight text-white whitespace-nowrap"
        >
          TCF Canada Pro
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          aria-label={t('Fermer le menu latéral', 'Close sidebar')}
          className="lg:hidden rounded-md p-1 text-slate-300 hover:bg-[#112240]"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-6">
        {variant === 'admin' ? (
          <>
            {isSuperAdmin ? (
              <div>
                <div className="px-3 mb-2 text-[11px] font-medium text-amber-300">
                  {isFounder
                    ? t('Fondateur · Direction', 'Founder · Executive')
                    : t('Super administration', 'Super Administration')}
                </div>
                <div className="space-y-1">{SUPER_ADMIN_NAV.map(renderNavLink)}</div>
              </div>
            ) : null}
            <div>
              <div className="px-3 mb-2 text-[11px] font-medium text-slate-400">
                {t('Administration', 'Administration')}
              </div>
              <div className="space-y-1">{ADMIN_NAV.map(renderNavLink)}</div>
            </div>
          </>
        ) : (
          <>
            <div>
              <div className="px-3 mb-2 text-[11px] font-medium text-slate-400">
                {t('Espace candidat', 'Candidate Space')}
              </div>
              <div className="space-y-1">{CANDIDATE_NAV.map(renderNavLink)}</div>
            </div>
            <div>
              <div className="px-3 mb-2 text-[11px] font-medium text-slate-400">
                {t('Épreuves TCF', 'TCF Modules')}
              </div>
              <div className="space-y-1">{MODULE_NAV.map(renderNavLink)}</div>
            </div>
          </>
        )}

        <div className="pt-4 border-t border-[#1A3056] space-y-1">
          {variant === 'admin' ? (
            <Link
              to="/app"
              onClick={() => setSidebarOpen(false)}
              className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-slate-300 hover:bg-[#112240] hover:text-white transition-colors"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{t('Espace candidat', 'Candidate Space')}</span>
            </Link>
          ) : isAdmin ? (
            <Link
              to={isSuperAdmin ? '/super-admin' : '/admin'}
              onClick={() => setSidebarOpen(false)}
              className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-slate-300 hover:bg-[#112240] hover:text-white transition-colors"
            >
              {isSuperAdmin ? (
                <Crown className="w-4 h-4 shrink-0 text-amber-300" aria-hidden="true" />
              ) : (
                <Shield className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
              <span>
                {isSuperAdmin
                  ? isFounder
                    ? t('Espace Fondateur', 'Founder Space')
                    : t('Super Administration', 'Super Admin')
                  : t('Administration', 'Admin Console')}
              </span>
            </Link>
          ) : null}
          <Link
            to="/"
            onClick={() => setSidebarOpen(false)}
            className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-slate-300 hover:bg-[#112240] hover:text-white transition-colors"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{t('Accueil public', 'Public Homepage')}</span>
          </Link>
        </div>
      </nav>

      <div className="border-t border-[#1A3056] p-4 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-[11px] text-slate-400">{t('Langue', 'Language')}</span>
          <LanguageSwitcher variant="dark" />
        </div>
        {user ? (
          <div className="space-y-3">
            <div className="min-w-0">
              <div className="truncate text-sm font-medium text-white">
                {profile?.fullName || user.email}
              </div>
              <div className="truncate text-xs text-slate-400">
                {isFounder
                  ? t('Fondateur · Super admin', 'Founder · Super Admin')
                  : profile?.role === 'super_admin'
                    ? t('Super administrateur', 'Super Administrator')
                    : profile?.role === 'admin'
                      ? t('Administrateur', 'Administrator')
                      : t('Candidat', 'Candidate')}
              </div>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#1A3056] bg-[#112240] px-3 py-2 text-xs font-medium text-slate-200 hover:bg-[#1A3056] transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t('Déconnexion', 'Sign Out')}</span>
            </button>
          </div>
        ) : (
          <Link
            to="/login"
            className="flex w-full items-center justify-center rounded-lg border border-[#1A3056] bg-[#112240] px-3 py-2 text-xs font-medium text-slate-200 hover:bg-[#1A3056] transition-colors"
          >
            {isConfigured ? t('Se connecter', 'Sign In') : t('Accéder à la connexion', 'Open Login')}
          </Link>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F4F6FA] flex">
      <aside className="hidden lg:block lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen">
        {sidebarContent}
      </aside>

      {sidebarOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#071022]/60"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-64 max-w-[82vw] h-full shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      ) : null}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-[#E2E7F0] bg-white px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label={t('Ouvrir la navigation', 'Open navigation sidebar')}
              className="lg:hidden flex h-9 w-9 items-center justify-center rounded-lg border border-[#E2E7F0] text-[#0B162C]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="text-xs text-[#64748B] truncate">{breadcrumb}</div>
              <h1 className="font-display text-base sm:text-lg font-semibold text-[#0B162C] truncate">
                {sectionTitle}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="hidden sm:block">
              <LanguageSwitcher variant="light" />
            </div>
            {action ? <div>{action}</div> : null}
          </div>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 max-w-7xl w-full mx-auto space-y-6">
          <IntegrationNotice scope={sectionTitle.toLowerCase()} />
          {children}
        </main>
      </div>
    </div>
  );
}
