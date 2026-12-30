import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Headphones,
  BookOpen,
  Mic,
  PenLine,
  ArrowRight,
  Clock,
  CreditCard,
  Award,
  RefreshCw,
} from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { EmptyState } from '../../components/shared/EmptyState';
import { ErrorState } from '../../components/shared/ErrorState';
import { StatusText } from '../../components/shared/StatusText';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import {
  isSubscriptionCurrentlyActive,
  listCandidateSubscriptions,
  listExamResults,
  listExamSessions,
} from '../../services/supabase/database';
import { TCF_MODULES } from '../../config/constants';
import type { CandidateSubscription, ExamResult, ExamSession } from '../../types';

const MODULE_ICONS = {
  CO: Headphones,
  CE: BookOpen,
  EO: Mic,
  EE: PenLine,
};

export function CandidateDashboardPage() {
  const { user, profile, isConfigured } = useAuth();
  const { lang, t } = useLanguage();
  const [sessions, setSessions] = useState<ExamSession[]>([]);
  const [results, setResults] = useState<ExamResult[]>([]);
  const [subscription, setSubscription] = useState<CandidateSubscription | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const locale = lang === 'fr' ? 'fr-FR' : 'en-CA';

  const loadDashboard = useCallback(async () => {
    if (!isConfigured || !user) return;
    setLoading(true);
    setLoadError(null);
    const [sessRes, resRes, subRes] = await Promise.all([
      listExamSessions(user.id),
      listExamResults(user.id),
      listCandidateSubscriptions(user.id),
    ]);
    if (sessRes.data) setSessions(sessRes.data.slice(0, 5));
    else if (sessRes.error) setSessions([]);
    if (resRes.data) setResults(resRes.data.slice(0, 5));
    else if (resRes.error) setResults([]);
    if (subRes.data && subRes.data.length > 0) {
      const activeSub =
        subRes.data.find((s) => isSubscriptionCurrentlyActive(s)) ?? null;
      setSubscription(activeSub);
    } else if (subRes.data || subRes.error) {
      setSubscription(null);
    }
    const err = sessRes.error || resRes.error || subRes.error;
    if (err) setLoadError(err);
    setLoading(false);
  }, [isConfigured, user]);

  useEffect(() => {
    if (!isConfigured || !user) return;
    let active = true;
    setLoading(true);
    setLoadError(null);
    Promise.all([
      listExamSessions(user.id),
      listExamResults(user.id),
      listCandidateSubscriptions(user.id),
    ]).then(([sessRes, resRes, subRes]) => {
      if (!active) return;
      if (sessRes.data) setSessions(sessRes.data.slice(0, 5));
      else if (sessRes.error) setSessions([]);
      if (resRes.data) setResults(resRes.data.slice(0, 5));
      else if (resRes.error) setResults([]);
      if (subRes.data && subRes.data.length > 0) {
        const activeSub =
          subRes.data.find((s) => isSubscriptionCurrentlyActive(s)) ?? null;
        setSubscription(activeSub);
      } else if (subRes.data || subRes.error) {
        setSubscription(null);
      }
      const err = sessRes.error || resRes.error || subRes.error;
      if (err) setLoadError(err);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [isConfigured, user]);

  function formatSessionStatus(status: ExamSession['status']): string {
    if (status === 'evaluated') return t('Évaluée', 'Evaluated');
    if (status === 'submitted') return t('Soumise', 'Submitted');
    return t('En cours', 'In progress');
  }

  return (
    <AppShell
      variant="candidate"
      breadcrumb={t('Espace candidat', 'Candidate Space')}
      sectionTitle={t('Tableau de bord', 'Dashboard')}
      action={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadDashboard}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD3E1] bg-white px-3 py-2 text-xs sm:text-sm font-medium text-[#0B162C] hover:bg-[#F4F6FA] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>{t('Actualiser', 'Refresh')}</span>
          </button>
          <Link
            to="/app/subscriptions"
            className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-xs sm:text-sm font-medium text-white hover:bg-[#1D4ED8] transition-colors whitespace-nowrap"
          >
            <CreditCard className="w-4 h-4" aria-hidden="true" />
            <span>{t('Gérer mon offre', 'Manage Plan')}</span>
          </Link>
        </div>
      }
    >
      {loadError ? (
        <ErrorState
          title={t(
            'Certaines données du tableau de bord sont indisponibles',
            'Some dashboard data could not be loaded'
          )}
          message={loadError}
          onRetry={loadDashboard}
          retrying={loading}
        />
      ) : null}

      {/* Account Summary Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-[#E2E7F0] bg-white p-5">
          <div className="text-xs font-medium text-[#64748B]">{t('Compte', 'Account')}</div>
          <div className="mt-2 truncate font-display text-base font-semibold text-[#0B162C]">
            {profile?.fullName || user?.email || t('Non connecté', 'Not signed in')}
          </div>
          <div className="mt-1">
            <StatusText
              tone={user ? 'success' : 'neutral'}
              label={user ? t('Session vérifiée', 'Session verified') : t('En attente de connexion', 'Awaiting sign-in')}
            />
          </div>
        </div>

        <div className="rounded-xl border border-[#E2E7F0] bg-white p-5">
          <div className="text-xs font-medium text-[#64748B]">{t('Abonnement', 'Subscription')}</div>
          <div className="mt-2 font-display text-base font-semibold text-[#0B162C]">
            {subscription ? subscription.planCode : t('Aucune offre active', 'No active plan')}
          </div>
          <div className="mt-1 text-xs text-[#475569]">
            {subscription?.expiresAt
              ? t(
                  `Valide jusqu'au ${new Date(subscription.expiresAt).toLocaleDateString(locale)}`,
                  `Valid until ${new Date(subscription.expiresAt).toLocaleDateString(locale)}`
                )
              : t('Activation vérifiée par le serveur', 'Server-verified activation')}
          </div>
        </div>

        <div className="rounded-xl border border-[#E2E7F0] bg-white p-5">
          <div className="text-xs font-medium text-[#64748B]">
            {t('Sessions enregistrées', 'Recorded Sessions')}
          </div>
          <div className="mt-2 font-mono tabular-nums text-2xl font-semibold text-[#0B162C]">
            {isConfigured && user ? sessions.length : '—'}
          </div>
          <div className="mt-1 text-xs text-[#475569]">
            {t('Tentatives récentes récupérées', 'Recent attempts fetched')}
          </div>
        </div>

        <div className="rounded-xl border border-[#E2E7F0] bg-white p-5">
          <div className="text-xs font-medium text-[#64748B]">
            {t('Statut du compte', 'Account Status')}
          </div>
          <div className="mt-2 font-display text-base font-semibold text-[#0B162C]">
            {profile?.accountStatus === 'active'
              ? t('Actif', 'Active')
              : profile?.accountStatus === 'suspended'
                ? t('Suspendu', 'Suspended')
                : profile?.accountStatus === 'restricted'
                  ? t('Restreint', 'Restricted')
                  : profile?.accountStatus || '—'}
          </div>
          <Link
            to="/app/profile"
            className="mt-1 inline-block text-xs font-medium text-[#2563EB] hover:text-[#1D4ED8]"
          >
            {t('Mettre à jour le profil', 'Update profile')}
          </Link>
        </div>
      </div>

      {/* Four TCF Modules Grid */}
      <section aria-labelledby="candidate-modules-heading" className="space-y-4">
        <div className="flex items-center justify-between">
          <h2
            id="candidate-modules-heading"
            className="font-display text-lg font-semibold text-[#0B162C]"
          >
            {t('Les 4 épreuves du TCF Canada', 'TCF Canada Examination Modules')}
          </h2>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {TCF_MODULES.map((mod) => {
            const Icon = MODULE_ICONS[mod.code];
            return (
              <Link
                key={mod.code}
                to={mod.route}
                className="group flex items-start justify-between gap-4 rounded-xl border border-[#E2E7F0] bg-white p-5 hover:border-[#2563EB] transition-colors"
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#2563EB]">
                    <Icon className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-mono text-xs text-[#64748B]">
                      {mod.code} · {mod.shortLabel}
                    </div>
                    <h3 className="font-display text-base font-semibold text-[#0B162C]">
                      {lang === 'fr' ? mod.frenchName : mod.englishName}
                    </h3>
                    <p className="mt-1 text-xs text-[#475569] leading-relaxed">
                      {mod.capabilities.join(' · ')}
                    </p>
                  </div>
                </div>
                <ArrowRight
                  className="w-4 h-4 shrink-0 text-[#64748B] group-hover:text-[#2563EB] mt-1"
                  aria-hidden="true"
                />
              </Link>
            );
          })}
        </div>
      </section>

      {/* Recent Activity */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="space-y-3">
          <h2 className="font-display text-base font-semibold text-[#0B162C]">
            {t('Sessions récentes', 'Recent Examination Sessions')}
          </h2>
          {loading ? (
            <div className="h-36 animate-pulse rounded-xl bg-[#E8ECF3]" />
          ) : sessions.length === 0 ? (
            <EmptyState
              icon={Clock}
              title={t('Aucune session pour le moment', 'No examination sessions yet')}
              description={t(
                'Vos sessions en cours et terminées (CO, CE, EO et EE) apparaîtront ici dès que le service sera synchronisé.',
                'Completed and in-progress CO, CE, EO, and EE sessions will appear here once synced.'
              )}
            />
          ) : (
            <div className="overflow-hidden rounded-xl border border-[#E2E7F0] bg-white">
              <ul className="divide-y divide-[#EEF2F7]">
                {sessions.map((s) => (
                  <li key={s.id} className="flex items-center justify-between gap-4 px-5 py-3.5 text-sm">
                    <div className="min-w-0">
                      <div className="font-medium text-[#0B162C] truncate">{s.exerciseTitle}</div>
                      <div className="text-xs text-[#64748B] font-mono">
                        {s.moduleCode} · {new Date(s.startedAt).toLocaleDateString(locale)}
                      </div>
                    </div>
                    <StatusText
                      tone={s.status === 'evaluated' ? 'success' : s.status === 'submitted' ? 'info' : 'warning'}
                      label={formatSessionStatus(s.status)}
                    />
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-[#0B162C]">
              {t('Résultats récents', 'Recent Results')}
            </h2>
            <Link to="/app/results" className="text-xs font-medium text-[#2563EB] hover:text-[#1D4ED8]">
              {t('Voir tout l’historique', 'View full history')}
            </Link>
          </div>
          {loading ? (
            <div className="h-36 animate-pulse rounded-xl bg-[#E8ECF3]" />
          ) : results.length === 0 ? (
            <EmptyState
              icon={Award}
              title={t('Aucun résultat disponible', 'No evaluation results available')}
              description={t(
                'Vos estimations d’entraînement et les retours pédagogiques apparaîtront ici après évaluation.',
                'Estimated practice results and administrator feedback will appear here once sessions are evaluated.'
              )}
            />
          ) : (
            <div className="overflow-hidden rounded-xl border border-[#E2E7F0] bg-white">
              <ul className="divide-y divide-[#EEF2F7]">
                {results.map((r) => (
                  <li key={r.id} className="flex items-center justify-between gap-4 px-5 py-3.5 text-sm">
                    <div className="min-w-0">
                      <div className="font-medium text-[#0B162C]">{r.moduleCode}</div>
                      <div className="text-xs text-[#64748B]">
                        {new Date(r.date).toLocaleDateString(locale)} ·{' '}
                        {r.isOfficialResult
                          ? t('Attestation officielle', 'Official attestation')
                          : t('Estimation de préparation', 'Platform estimate')}
                      </div>
                    </div>
                    <div className="font-mono tabular-nums font-semibold text-[#0B162C]">
                      {r.scoreValue !== null && r.scoreScaleMax !== null
                        ? `${r.scoreValue} / ${r.scoreScaleMax}`
                        : r.percentage !== null
                          ? `${r.percentage}%`
                          : '—'}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
