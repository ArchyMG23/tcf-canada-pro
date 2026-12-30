import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  CreditCard,
  FolderKanban,
  FileUp,
  CheckSquare,
  ClipboardList,
  ArrowRight,
  Database,
  RefreshCw,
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
  listExamSessions,
  listExercises,
  listExerciseSeries,
} from '../../services/supabase/database';
import { SUPABASE_PROJECT_META } from '../../config/constants';
import type { AdminActivityLog, ServerConfigStatus } from '../../types';

interface OverviewStats {
  candidatesCount: number | null;
  publishedSeriesCount: number | null;
  totalSeriesCount: number | null;
  publishedExercisesCount: number | null;
  totalExercisesCount: number | null;
  sessionsCount: number | null;
  subscriptionsCount: number | null;
  activeSubscriptionsCount: number | null;
}

export function AdminOverviewPage() {
  const { isConfigured, isAdmin } = useAuth();
  const { lang, t } = useLanguage();
  const [configStatus, setConfigStatus] = useState<ServerConfigStatus | null>(null);
  const [stats, setStats] = useState<OverviewStats>({
    candidatesCount: null,
    publishedSeriesCount: null,
    totalSeriesCount: null,
    publishedExercisesCount: null,
    totalExercisesCount: null,
    sessionsCount: null,
    subscriptionsCount: null,
    activeSubscriptionsCount: null,
  });
  const [activityLogs, setActivityLogs] = useState<AdminActivityLog[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const locale = lang === 'fr' ? 'fr-FR' : 'en-CA';

  const loadOverview = useCallback(async () => {
    if (!isConfigured || !isAdmin) return;
    setLoading(true);
    setLoadError(null);
    const [pRes, sRes, eRes, sessRes, subRes, logRes] = await Promise.all([
      listAllProfiles(),
      listExerciseSeries(undefined, false),
      listExercises(undefined, false),
      listExamSessions(),
      listCandidateSubscriptions(),
      listAdminActivityLogs(8),
    ]);

    setStats({
      candidatesCount: pRes.data ? pRes.data.length : null,
      publishedSeriesCount: sRes.data
        ? sRes.data.filter((x) => x.status === 'published').length
        : null,
      totalSeriesCount: sRes.data ? sRes.data.length : null,
      publishedExercisesCount: eRes.data
        ? eRes.data.filter((x) => x.status === 'published').length
        : null,
      totalExercisesCount: eRes.data ? eRes.data.length : null,
      sessionsCount: sessRes.data ? sessRes.data.length : null,
      subscriptionsCount: subRes.data ? subRes.data.length : null,
      activeSubscriptionsCount: subRes.data
        ? subRes.data.filter((x) => isSubscriptionCurrentlyActive(x)).length
        : null,
    });
    setActivityLogs(logRes.data ?? []);

    const errors = [
      pRes.error,
      sRes.error,
      eRes.error,
      sessRes.error,
      subRes.error,
      logRes.error,
    ].filter(Boolean);
    if (errors.length > 0) {
      setLoadError(errors[0] as string);
    }
    setLoading(false);
  }, [isConfigured, isAdmin]);

  useEffect(() => {
    let mounted = true;
    fetchServerConfigStatus().then((res) => {
      if (mounted && res.data) setConfigStatus(res.data);
    });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const adminSections = [
    {
      to: '/admin/candidates',
      title: t('Comptes candidats', 'Candidate Accounts'),
      description: t(
        'Consulter les profils inscrits, leur rôle, leur statut de compte et leurs abonnements.',
        'Inspect registered profiles, roles, account status, and subscriptions.'
      ),
      icon: Users,
    },
    {
      to: '/admin/subscriptions',
      title: t('Abonnements et transactions', 'Subscriptions & Transactions'),
      description: t(
        'Suivre les offres Bronze, Silver et Gold, les abonnements et l’historique des transactions.',
        'Review Bronze, Silver, and Gold plans, subscriptions, and transaction history.'
      ),
      icon: CreditCard,
    },
    {
      to: '/admin/content',
      title: t('Catégories, séries et exercices', 'Categories, Series & Exercises'),
      description: t(
        'Créer, modifier, ordonner, publier et dépublier les contenus du TCF Canada.',
        'Create, edit, order, publish, and unpublish TCF examination content.'
      ),
      icon: FolderKanban,
    },
    {
      to: '/admin/media',
      title: t('Médiathèque privée', 'Media Library'),
      description: t(
        'Importer et prévisualiser les médias privés des quatre espaces de stockage.',
        'Upload and preview private media across the four storage buckets.'
      ),
      icon: FileUp,
    },
    {
      to: '/admin/corrections',
      title: t('Corrections', 'Corrections'),
      description: t(
        'Rédiger les corrections pédagogiques et les associer aux exercices et questions.',
        'Author reference corrections and link them to exercises and questions.'
      ),
      icon: CheckSquare,
    },
    {
      to: '/admin/sessions',
      title: t('Sessions et résultats', 'Sessions & Results'),
      description: t(
        'Examiner les tentatives des candidats, les statuts de session et les évaluations.',
        'Review candidate examination attempts, session statuses, and evaluations.'
      ),
      icon: ClipboardList,
    },
  ];

  function displayCount(val: number | null): string {
    if (loading) return '…';
    if (val === null) return '—';
    return String(val);
  }

  return (
    <AppShell
      variant="admin"
      breadcrumb={t('Console d’administration', 'Administration Console')}
      sectionTitle={t('Vue d’ensemble', 'Overview')}
      action={
        <button
          type="button"
          onClick={loadOverview}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD3E1] bg-white px-3 py-1.5 text-xs font-medium text-[#0B162C] hover:bg-[#F4F6FA] disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>{t('Actualiser', 'Refresh')}</span>
        </button>
      }
    >
      {loadError ? (
        <ErrorState
          title={t(
            'Certaines données de synthèse n’ont pas pu être chargées',
            'Some overview metrics could not be loaded'
          )}
          message={loadError}
          onRetry={loadOverview}
          retrying={loading}
        />
      ) : null}

      {/* Real Supabase KPIs */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-[#E2E7F0] bg-white p-5">
          <div className="text-xs font-medium text-[#64748B]">
            {t('Comptes enregistrés', 'Registered accounts')}
          </div>
          <div className="mt-2 font-mono tabular-nums text-2xl font-semibold text-[#0B162C]">
            {displayCount(stats.candidatesCount)}
          </div>
          <div className="mt-1 text-[11px] text-[#64748B]">
            {t('Source : profiles', 'Source: profiles')}
          </div>
        </div>

        <div className="rounded-xl border border-[#E2E7F0] bg-white p-5">
          <div className="text-xs font-medium text-[#64748B]">
            {t('Séries publiées', 'Published series')}
          </div>
          <div className="mt-2 font-mono tabular-nums text-2xl font-semibold text-[#0B162C]">
            {displayCount(stats.publishedSeriesCount)}
            {stats.totalSeriesCount !== null ? (
              <span className="text-sm font-normal text-[#64748B]"> / {stats.totalSeriesCount}</span>
            ) : null}
          </div>
          <div className="mt-1 text-[11px] text-[#64748B]">
            {t('Source : exercise_series', 'Source: exercise_series')}
          </div>
        </div>

        <div className="rounded-xl border border-[#E2E7F0] bg-white p-5">
          <div className="text-xs font-medium text-[#64748B]">
            {t('Exercices publiés', 'Published exercises')}
          </div>
          <div className="mt-2 font-mono tabular-nums text-2xl font-semibold text-[#0B162C]">
            {displayCount(stats.publishedExercisesCount)}
            {stats.totalExercisesCount !== null ? (
              <span className="text-sm font-normal text-[#64748B]"> / {stats.totalExercisesCount}</span>
            ) : null}
          </div>
          <div className="mt-1 text-[11px] text-[#64748B]">
            {t('Source : exercises', 'Source: exercises')}
          </div>
        </div>

        <div className="rounded-xl border border-[#E2E7F0] bg-white p-5">
          <div className="text-xs font-medium text-[#64748B]">
            {t('Sessions / Abonnements actifs', 'Sessions / Active subs')}
          </div>
          <div className="mt-2 font-mono tabular-nums text-2xl font-semibold text-[#0B162C]">
            {displayCount(stats.sessionsCount)}
            <span className="text-sm font-normal text-[#64748B]">
              {' '}
              · {displayCount(stats.activeSubscriptionsCount)}
            </span>
          </div>
          <div className="mt-1 text-[11px] text-[#64748B]">
            {t('Total abonnements : ', 'Total subscriptions: ')}
            {displayCount(stats.subscriptionsCount)}
          </div>
        </div>
      </section>

      {/* Environment Readiness Summary */}
      <section className="rounded-xl border border-[#E2E7F0] bg-white p-6">
        <div className="flex items-center gap-2.5">
          <Database className="w-5 h-5 text-[#2563EB]" aria-hidden="true" />
          <h2 className="font-display text-base font-semibold text-[#0B162C]">
            {t('État de la connexion au serveur', 'Backend Integration Readiness')}
          </h2>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 border-t border-[#EEF2F7] pt-5">
          <div>
            <div className="text-xs text-[#64748B]">{t('Projet cible', 'Target Project')}</div>
            <div className="mt-1 font-mono text-sm font-medium text-[#0B162C]">
              {SUPABASE_PROJECT_META.projectName}
            </div>
            <div className="font-mono text-[11px] text-[#64748B]">
              {SUPABASE_PROJECT_META.projectRef} · {SUPABASE_PROJECT_META.region}
            </div>
          </div>

          <div>
            <div className="text-xs text-[#64748B]">
              {t('Connexion navigateur', 'Browser Supabase Client')}
            </div>
            <div className="mt-1.5">
              <StatusText
                tone={configStatus?.clientConfigured ? 'success' : 'warning'}
                label={
                  configStatus?.clientConfigured
                    ? t('Configurée', 'Configured')
                    : t('En attente des clés', 'Pending keys')
                }
              />
            </div>
          </div>

          <div>
            <div className="text-xs text-[#64748B]">
              {t('Clé serveur administrateur', 'Server Admin Role Key')}
            </div>
            <div className="mt-1.5">
              <StatusText
                tone={configStatus?.serverAdminConfigured ? 'success' : 'warning'}
                label={
                  configStatus?.serverAdminConfigured
                    ? t('Configurée', 'Configured')
                    : t('En attente du secret', 'Pending secret')
                }
              />
            </div>
          </div>

          <div>
            <div className="text-xs text-[#64748B]">
              {t('Paiement en ligne', 'Payment Processing')}
            </div>
            <div className="mt-1.5">
              <StatusText
                tone="neutral"
                label={t('Non encore implémenté', 'Not implemented yet')}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Admin Workspaces Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {adminSections.map((item) => {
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
                  <ArrowRight
                    className="w-4 h-4 text-[#64748B] group-hover:text-[#2563EB]"
                    aria-hidden="true"
                  />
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
      </div>

      {/* Recent Admin Activity Logs (Real Data Only) */}
      <section className="rounded-xl border border-[#E2E7F0] bg-white p-6">
        <h2 className="font-display text-base font-semibold text-[#0B162C]">
          {t('Activité récente de l’administration', 'Recent administration activity')}
        </h2>
        {activityLogs.length === 0 ? (
          <p className="mt-3 text-xs text-[#64748B]">
            {t(
              'Aucun journal d’activité administrateur disponible pour le moment.',
              'No administrator activity log entries available yet.'
            )}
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
                {activityLogs.map((entry) => (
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
