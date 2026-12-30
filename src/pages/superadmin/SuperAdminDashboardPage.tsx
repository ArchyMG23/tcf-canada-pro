import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  ShieldCheck,
  CreditCard,
  FolderKanban,
  ClipboardList,
  ScrollText,
  Settings,
  AlertTriangle,
  ArrowRight,
  RefreshCw,
  Crown,
} from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { ErrorState } from '../../components/shared/ErrorState';
import { StatusText } from '../../components/shared/StatusText';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { fetchServerConfigStatus } from '../../services/api/serverApi';
import {
  isSubscriptionCurrentlyActive,
  listAdminActivityLogs,
  listAllProfiles,
  listCandidateSubscriptions,
  listExamResults,
  listExamSessions,
  listExercises,
  listExerciseSeries,
  listPaymentTransactions,
} from '../../services/supabase/database';
import type {
  AdminActivityLog,
  CandidateSubscription,
  ExamResult,
  ExamSession,
  Exercise,
  ExerciseSeries,
  PaymentTransaction,
  ServerConfigStatus,
  UserProfile,
} from '../../types';

export function SuperAdminDashboardPage() {
  const { isConfigured, isSuperAdmin, isFounder } = useAuth();
  const { lang, t } = useLanguage();
  const [configStatus, setConfigStatus] = useState<ServerConfigStatus | null>(null);
  const [profiles, setProfiles] = useState<UserProfile[]>([]);
  const [series, setSeries] = useState<ExerciseSeries[]>([]);
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [subscriptions, setSubscriptions] = useState<CandidateSubscription[]>([]);
  const [transactions, setTransactions] = useState<PaymentTransaction[]>([]);
  const [sessions, setSessions] = useState<ExamSession[]>([]);
  const [results, setResults] = useState<ExamResult[]>([]);
  const [logs, setLogs] = useState<AdminActivityLog[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const locale = lang === 'fr' ? 'fr-FR' : 'en-CA';

  const loadAll = useCallback(async () => {
    if (!isConfigured || !isSuperAdmin) return;
    setLoading(true);
    setLoadError(null);
    const [pRes, sRes, eRes, subRes, txRes, sessRes, resRes, logRes] = await Promise.all([
      listAllProfiles(),
      listExerciseSeries(undefined, false),
      listExercises(undefined, false),
      listCandidateSubscriptions(),
      listPaymentTransactions(),
      listExamSessions(),
      listExamResults(),
      listAdminActivityLogs(12),
    ]);
    setProfiles(pRes.data ?? []);
    setSeries(sRes.data ?? []);
    setExercises(eRes.data ?? []);
    setSubscriptions(subRes.data ?? []);
    setTransactions(txRes.data ?? []);
    setSessions(sessRes.data ?? []);
    setResults(resRes.data ?? []);
    setLogs(logRes.data ?? []);

    const firstErr =
      pRes.error ||
      sRes.error ||
      eRes.error ||
      subRes.error ||
      txRes.error ||
      sessRes.error ||
      resRes.error ||
      logRes.error;
    if (firstErr) setLoadError(firstErr);
    setLoading(false);
  }, [isConfigured, isSuperAdmin]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    let mounted = true;
    fetchServerConfigStatus().then((res) => {
      if (mounted && res.data) setConfigStatus(res.data);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const stats = useMemo(() => {
    const sevenDaysAgo = Date.now() - 7 * 86400000;
    const candidates = profiles.filter((p) => p.role === 'candidate');
    const admins = profiles.filter((p) => p.role === 'admin' || p.role === 'super_admin');
    const superAdmins = profiles.filter((p) => p.role === 'super_admin');
    const activeCandidates = candidates.filter((p) => !p.accountStatus || p.accountStatus === 'active');
    const suspendedCandidates = profiles.filter((p) => p.accountStatus === 'suspended');
    const restrictedCandidates = profiles.filter((p) => p.accountStatus === 'restricted');
    const recentSignups = profiles.filter(
      (p) => p.createdAt && new Date(p.createdAt).getTime() >= sevenDaysAgo
    );

    const activeSubs = subscriptions.filter((s) => isSubscriptionCurrentlyActive(s));
    const staleActiveSubs = subscriptions.filter(
      (s) => s.status === 'active' && !isSubscriptionCurrentlyActive(s)
    );
    const expiredSubs = subscriptions.filter(
      (s) => s.status === 'expired' || (s.status === 'active' && !isSubscriptionCurrentlyActive(s))
    );

    const revenueByCurrency = new Map<string, number>();
    let confirmedTxCount = 0;
    for (const tx of transactions) {
      if (tx.status === 'confirmed' || tx.status === 'paid' || tx.status === 'succeeded') {
        confirmedTxCount += 1;
        revenueByCurrency.set(
          tx.currency,
          (revenueByCurrency.get(tx.currency) ?? 0) + tx.amount
        );
      }
    }

    const abandonedSessions = sessions.filter((s) => s.status === 'abandoned');
    const evaluatedSessions = sessions.filter((s) => s.status === 'evaluated');
    const byModule = {
      CO: sessions.filter((s) => s.moduleCode === 'CO').length,
      CE: sessions.filter((s) => s.moduleCode === 'CE').length,
      EO: sessions.filter((s) => s.moduleCode === 'EO').length,
      EE: sessions.filter((s) => s.moduleCode === 'EE').length,
    };

    return {
      candidatesCount: candidates.length,
      activeCandidatesCount: activeCandidates.length,
      suspendedCount: suspendedCandidates.length,
      restrictedCount: restrictedCandidates.length,
      recentSignupsCount: recentSignups.length,
      adminsCount: admins.length,
      superAdminsCount: superAdmins.length,
      publishedSeriesCount: series.filter((s) => s.status === 'published').length,
      publishedExercisesCount: exercises.filter((e) => e.status === 'published').length,
      activeSubsCount: activeSubs.length,
      staleActiveSubsCount: staleActiveSubs.length,
      expiredSubsCount: expiredSubs.length,
      confirmedTxCount,
      revenueEntries: Array.from(revenueByCurrency.entries()),
      sessionsCount: sessions.length,
      evaluatedSessionsCount: evaluatedSessions.length,
      abandonedSessionsCount: abandonedSessions.length,
      resultsCount: results.length,
      byModule,
    };
  }, [profiles, series, exercises, subscriptions, transactions, sessions, results]);

  const alerts = useMemo(() => {
    const items: Array<{ tone: 'warn' | 'info'; text: string; to: string }> = [];
    if (stats.suspendedCount > 0) {
      items.push({
        tone: 'warn',
        text: t(
          `${stats.suspendedCount} compte(s) actuellement suspendu(s).`,
          `${stats.suspendedCount} account(s) currently suspended.`
        ),
        to: '/admin/candidates',
      });
    }
    if (stats.staleActiveSubsCount > 0) {
      items.push({
        tone: 'warn',
        text: t(
          `${stats.staleActiveSubsCount} abonnement(s) au statut « active » ont dépassé leur date d’expiration.`,
          `${stats.staleActiveSubsCount} subscription(s) marked active are past their expiration date.`
        ),
        to: '/admin/subscriptions',
      });
    }
    if (stats.abandonedSessionsCount > 0) {
      items.push({
        tone: 'info',
        text: t(
          `${stats.abandonedSessionsCount} session(s) interrompue(s) ou abandonnée(s) détectée(s).`,
          `${stats.abandonedSessionsCount} interrupted or abandoned session(s) detected.`
        ),
        to: '/admin/sessions',
      });
    }
    if (configStatus && !configStatus.serverAdminConfigured) {
      items.push({
        tone: 'warn',
        text: t(
          'Clé serveur administrateur absente : les opérations privilégiées (création d’admin, révocation d’appareil, modification des rôles) nécessitent SUPABASE_SERVICE_ROLE_KEY côté serveur.',
          'Server admin key missing: privileged operations require SUPABASE_SERVICE_ROLE_KEY on the server.'
        ),
        to: '/super-admin/settings',
      });
    }
    if (configStatus && !configStatus.paymentProviderConfigured) {
      items.push({
        tone: 'info',
        text: t(
          'Paiement en ligne inactif : aucun prestataire réel n’est encore connecté.',
          'Online payments inactive: no real payment provider connected yet.'
        ),
        to: '/admin/subscriptions',
      });
    }
    return items;
  }, [stats, configStatus, t]);

  const workspaces = [
    {
      to: '/super-admin/administrators',
      title: t('Administrateurs & rôles', 'Administrators & Roles'),
      description: t(
        'Créer des administrateurs, gérer la hiérarchie des rôles et protéger le compte Fondateur.',
        'Create administrators, manage role hierarchy, and protect the Founder account.'
      ),
      icon: ShieldCheck,
    },
    {
      to: '/admin/candidates',
      title: t('Candidats & appareils', 'Candidates & Devices'),
      description: t(
        'Rechercher, filtrer, consulter les profils/historiques, gérer les statuts et révoquer les appareils.',
        'Search, filter, inspect histories, manage account statuses, and revoke devices.'
      ),
      icon: Users,
    },
    {
      to: '/admin/content',
      title: t('Gestion pédagogique', 'Curriculum Management'),
      description: t(
        'Séries, exercices, questions QCM/ouvertes, médias privés et corrections CO/CE/EO/EE.',
        'Series, exercises, MCQ/open questions, private media, and CO/CE/EO/EE corrections.'
      ),
      icon: FolderKanban,
    },
    {
      to: '/admin/sessions',
      title: t('Examens & résultats', 'Exams & Results'),
      description: t(
        'Sessions par module et statut, tentatives abandonnées et distinction estimation / officiel.',
        'Sessions by module/status, abandoned attempts, and estimate vs. official distinction.'
      ),
      icon: ClipboardList,
    },
    {
      to: '/admin/subscriptions',
      title: t('Forfaits & finances', 'Plans & Financials'),
      description: t(
        'Bronze/Silver/Gold, abonnements candidats, transactions confirmées et gestion manuelle.',
        'Bronze/Silver/Gold plans, subscriptions, confirmed transactions, and manual actions.'
      ),
      icon: CreditCard,
    },
    {
      to: '/super-admin/settings',
      title: t('Site public & paramètres', 'Public Site & Settings'),
      description: t(
        'Textes publics, FAQ, SEO, état des clés et sécurité générale de la plateforme.',
        'Public texts, FAQ, SEO, configuration readiness, and platform security settings.'
      ),
      icon: Settings,
    },
    {
      to: '/super-admin/logs',
      title: t('Sécurité & journaux d’audit', 'Security & Audit Logs'),
      description: t(
        'Historique complet des opérations sensibles, changements de rôles et alertes système.',
        'Full audit trail of sensitive operations, role changes, and system alerts.'
      ),
      icon: ScrollText,
    },
  ];

  const val = (n: number) => (loading ? '…' : loadError && profiles.length === 0 ? '—' : String(n));

  return (
    <AppShell
      variant="admin"
      breadcrumb={
        isFounder
          ? t('Espace Fondateur / Tableau de bord', 'Founder Space / Dashboard')
          : t('Super administration / Tableau de bord', 'Super Admin / Dashboard')
      }
      sectionTitle={
        isFounder
          ? t('Tableau de bord Fondateur', 'Founder Dashboard')
          : t('Tableau de bord Super Administrateur', 'Super Admin Dashboard')
      }
      action={
        <button
          type="button"
          onClick={loadAll}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD3E1] bg-white px-3 py-1.5 text-xs font-medium text-[#0B162C] hover:bg-[#F4F6FA] disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>{t('Actualiser', 'Refresh')}</span>
        </button>
      }
    >
      {/* Role Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#1A3056] bg-[#0B162C] px-5 py-4 text-white">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#1D56EB]/25 text-amber-300">
            <Crown className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <div className="font-display text-sm font-semibold">
              {isFounder
                ? t('Propriétaire fondateur · Privilèges maximaux actifs', 'Founder Owner · Maximum privileges active')
                : t('Super Administrateur · Contrôle global actif', 'Super Administrator · Global control active')}
            </div>
            <p className="text-xs text-slate-300">
              {t(
                'Toutes les statistiques ci-dessous proviennent en direct des tables Supabase réelles (aucun chiffre fictif).',
                'All metrics below come live from real Supabase tables (zero mock figures).'
              )}
            </p>
          </div>
        </div>
        <StatusText
          tone={configStatus?.serverAdminConfigured ? 'success' : 'warning'}
          label={
            configStatus?.serverAdminConfigured
              ? t('API privilégiée prête', 'Privileged API ready')
              : t('Clé serveur en attente', 'Server key pending')
          }
        />
      </div>

      {loadError ? (
        <ErrorState
          title={t('Certaines données n’ont pas pu être chargées', 'Some data could not be loaded')}
          message={loadError}
          onRetry={loadAll}
          retrying={loading}
        />
      ) : null}

      {/* Core Real KPIs */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-[#E2E7F0] bg-white p-5">
          <div className="text-xs font-medium text-[#64748B]">
            {t('Candidats (inscrits 7j)', 'Candidates (last 7d)')}
          </div>
          <div className="mt-2 font-mono tabular-nums text-2xl font-semibold text-[#0B162C]">
            {val(stats.candidatesCount)}
            <span className="ml-2 text-xs font-normal text-[#166534]">
              +{val(stats.recentSignupsCount)}
            </span>
          </div>
          <div className="mt-1 text-[11px] text-[#64748B]">
            {t(
              `Actifs : ${stats.activeCandidatesCount} · Suspendus : ${stats.suspendedCount} · Restreints : ${stats.restrictedCount}`,
              `Active: ${stats.activeCandidatesCount} · Suspended: ${stats.suspendedCount} · Restricted: ${stats.restrictedCount}`
            )}
          </div>
        </div>

        <div className="rounded-xl border border-[#E2E7F0] bg-white p-5">
          <div className="text-xs font-medium text-[#64748B]">
            {t('Équipe administrative', 'Administration team')}
          </div>
          <div className="mt-2 font-mono tabular-nums text-2xl font-semibold text-[#0B162C]">
            {val(stats.adminsCount)}
          </div>
          <div className="mt-1 text-[11px] text-[#64748B]">
            {t(
              `Dont super_admin : ${stats.superAdminsCount}`,
              `Including super_admin: ${stats.superAdminsCount}`
            )}
          </div>
        </div>

        <div className="rounded-xl border border-[#E2E7F0] bg-white p-5">
          <div className="text-xs font-medium text-[#64748B]">
            {t('Abonnements actifs / expirés', 'Active / expired subs')}
          </div>
          <div className="mt-2 font-mono tabular-nums text-2xl font-semibold text-[#0B162C]">
            {val(stats.activeSubsCount)}
            <span className="text-sm font-normal text-[#64748B]"> / {val(stats.expiredSubsCount)}</span>
          </div>
          <div className="mt-1 text-[11px] text-[#64748B]">
            {t(`Total : ${subscriptions.length}`, `Total: ${subscriptions.length}`)}
          </div>
        </div>

        <div className="rounded-xl border border-[#E2E7F0] bg-white p-5">
          <div className="text-xs font-medium text-[#64748B]">
            {t('Revenus confirmés', 'Confirmed revenue')}
          </div>
          <div className="mt-2 font-mono tabular-nums text-xl font-semibold text-[#0B162C]">
            {stats.revenueEntries.length === 0
              ? '0'
              : stats.revenueEntries
                  .map(([curr, amt]) => `${amt.toLocaleString(locale)} ${curr}`)
                  .join(' · ')}
          </div>
          <div className="mt-1 text-[11px] text-[#64748B]">
            {t(
              `${stats.confirmedTxCount} transaction(s) confirmée(s) / ${transactions.length}`,
              `${stats.confirmedTxCount} confirmed / ${transactions.length} transactions`
            )}
          </div>
        </div>
      </section>

      {/* Content & Exams Breakdown */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-[#E2E7F0] bg-white p-5 space-y-3">
          <div className="text-sm font-semibold text-[#0B162C]">
            {t('Examens & simulations par module', 'Exams & simulations by module')}
          </div>
          <div className="grid grid-cols-4 gap-2 text-center">
            {(['CO', 'CE', 'EO', 'EE'] as const).map((mod) => (
              <div key={mod} className="rounded-lg border border-[#E2E7F0] bg-[#F8FAFD] p-3">
                <div className="font-mono text-xs text-[#64748B]">{mod}</div>
                <div className="mt-1 font-mono text-lg font-semibold text-[#0B162C]">
                  {val(stats.byModule[mod])}
                </div>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-4 text-xs text-[#475569] pt-1">
            <span>
              {t(`Sessions totales : ${stats.sessionsCount}`, `Total sessions: ${stats.sessionsCount}`)}
            </span>
            <span>
              {t(`Évaluées : ${stats.evaluatedSessionsCount}`, `Evaluated: ${stats.evaluatedSessionsCount}`)}
            </span>
            <span>
              {t(`Abandonnées : ${stats.abandonedSessionsCount}`, `Abandoned: ${stats.abandonedSessionsCount}`)}
            </span>
            <span>
              {t(`Résultats : ${stats.resultsCount}`, `Results: ${stats.resultsCount}`)}
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-[#E2E7F0] bg-white p-5 space-y-3">
          <div className="text-sm font-semibold text-[#0B162C]">
            {t('Alertes & points d’attention réels', 'Live alerts & attention items')}
          </div>
          {alerts.length === 0 ? (
            <p className="text-xs text-[#166534]">
              {t('Aucune alerte critique détectée.', 'No critical alerts detected.')}
            </p>
          ) : (
            <ul className="space-y-2">
              {alerts.map((al, i) => (
                <li key={i}>
                  <Link
                    to={al.to}
                    className={`flex items-start gap-2.5 rounded-lg border px-3 py-2 text-xs transition-colors ${
                      al.tone === 'warn'
                        ? 'border-[#FDE68A] bg-[#FFFBEB] text-[#92400E] hover:bg-[#FEF3C7]'
                        : 'border-[#E2E7F0] bg-[#F8FAFD] text-[#334155] hover:bg-[#F1F5F9]'
                    }`}
                  >
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{al.text}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* Workspaces Grid */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {workspaces.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.to}
              to={item.to}
              className="group flex flex-col justify-between rounded-xl border border-[#E2E7F0] bg-white p-5 hover:border-[#2563EB] transition-colors"
            >
              <div>
                <div className="flex items-center justify-between">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#2563EB]">
                    <Icon className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <ArrowRight className="w-4 h-4 text-[#64748B] group-hover:text-[#2563EB]" aria-hidden="true" />
                </div>
                <h3 className="mt-4 font-display text-base font-semibold text-[#0B162C]">
                  {item.title}
                </h3>
                <p className="mt-1.5 text-xs text-[#475569] leading-relaxed">
                  {item.description}
                </p>
              </div>
            </Link>
          );
        })}
      </section>

      {/* Recent Audit Activity */}
      <section className="rounded-xl border border-[#E2E7F0] bg-white p-6">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-semibold text-[#0B162C]">
            {t('Activité récente de la plateforme', 'Recent platform activity')}
          </h2>
          <Link to="/super-admin/logs" className="text-xs font-medium text-[#2563EB] hover:underline">
            {t('Voir tous les journaux', 'View all logs')}
          </Link>
        </div>
        {logs.length === 0 ? (
          <p className="mt-3 text-xs text-[#64748B]">
            {t('Aucun événement journalisé pour le moment.', 'No audit events recorded yet.')}
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E2E7F0] text-[#64748B]">
                <tr>
                  <th className="py-2 pr-4 font-medium">{t('Action', 'Action')}</th>
                  <th className="py-2 pr-4 font-medium">{t('Entité', 'Entity')}</th>
                  <th className="py-2 font-medium">{t('Date', 'Date')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2F7]">
                {logs.map((entry) => (
                  <tr key={entry.id}>
                    <td className="py-2.5 pr-4 font-medium text-[#0B162C]">{entry.action}</td>
                    <td className="py-2.5 pr-4 font-mono text-[#475569]">
                      {entry.entityType}
                      {entry.entityId ? ` · ${entry.entityId.slice(0, 8)}...` : ''}
                    </td>
                    <td className="py-2.5 font-mono text-[#64748B]">
                      {new Date(entry.createdAt).toLocaleString(locale)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </AppShell>
  );
}
