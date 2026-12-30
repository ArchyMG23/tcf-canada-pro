import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ScrollText,
  Search,
  RefreshCw,
  AlertTriangle,
  ShieldCheck,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { EmptyState } from '../../components/shared/EmptyState';
import { ErrorState } from '../../components/shared/ErrorState';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { fetchServerConfigStatus } from '../../services/api/serverApi';
import {
  isSubscriptionCurrentlyActive,
  listAdminActivityLogs,
  listAllProfiles,
  listCandidateSubscriptions,
  listExamSessions,
} from '../../services/supabase/database';
import type {
  AdminActivityLog,
  CandidateSubscription,
  ExamSession,
  ServerConfigStatus,
  UserProfile,
} from '../../types';

const PAGE_SIZE = 20;

export function SuperAdminLogsPage() {
  const { isConfigured, isSuperAdmin } = useAuth();
  const { lang, t } = useLanguage();
  const [tab, setTab] = useState<'all' | 'roles' | 'alerts'>('all');

  const [logs, setLogs] = useState<AdminActivityLog[]>([]);
  const [profiles, setProfiles] = useState<UserProfile[]>([]);
  const [subscriptions, setSubscriptions] = useState<CandidateSubscription[]>([]);
  const [sessions, setSessions] = useState<ExamSession[]>([]);
  const [configStatus, setConfigStatus] = useState<ServerConfigStatus | null>(null);

  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [entityFilter, setEntityFilter] = useState('ALL');
  const [page, setPage] = useState(1);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const locale = lang === 'fr' ? 'fr-FR' : 'en-CA';

  const loadData = useCallback(async () => {
    if (!isConfigured || !isSuperAdmin) return;
    setLoading(true);
    setLoadError(null);
    const [logRes, profRes, subRes, sessRes, cfgRes] = await Promise.all([
      listAdminActivityLogs(200),
      listAllProfiles(),
      listCandidateSubscriptions(),
      listExamSessions(),
      fetchServerConfigStatus(),
    ]);
    setLogs(logRes.data ?? []);
    setProfiles(profRes.data ?? []);
    setSubscriptions(subRes.data ?? []);
    setSessions(sessRes.data ?? []);
    if (cfgRes.data) setConfigStatus(cfgRes.data);

    const err = logRes.error || profRes.error || subRes.error || sessRes.error;
    if (err) setLoadError(err);
    setLoading(false);
  }, [isConfigured, isSuperAdmin]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    setPage(1);
  }, [tab, search, entityFilter]);

  const entityTypes = useMemo(() => {
    const unique = new Set<string>();
    for (const entry of logs) {
      if (entry.entityType) unique.add(entry.entityType);
    }
    return Array.from(unique).sort();
  }, [logs]);

  const profileEmailById = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of profiles) map.set(p.id, p.email);
    return map;
  }, [profiles]);

  const filteredLogs = useMemo(() => {
    return logs.filter((entry) => {
      if (tab === 'roles') {
        const isRoleOrSec =
          entry.entityType === 'user_roles' ||
          entry.entityType === 'device_registrations' ||
          entry.action.toLowerCase().includes('role') ||
          entry.action.toLowerCase().includes('admin') ||
          entry.action.toLowerCase().includes('status') ||
          entry.action.toLowerCase().includes('revoke');
        if (!isRoleOrSec) return false;
      }
      if (entityFilter !== 'ALL' && entry.entityType !== entityFilter) return false;
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      const detailsText = entry.details ? JSON.stringify(entry.details).toLowerCase() : '';
      const actorEmail = entry.adminId ? (profileEmailById.get(entry.adminId) || '').toLowerCase() : '';
      return (
        entry.action.toLowerCase().includes(q) ||
        entry.entityType.toLowerCase().includes(q) ||
        (entry.entityId || '').toLowerCase().includes(q) ||
        actorEmail.includes(q) ||
        detailsText.includes(q)
      );
    });
  }, [logs, tab, entityFilter, search, profileEmailById]);

  const totalPages = Math.max(1, Math.ceil(filteredLogs.length / PAGE_SIZE));
  const pagedLogs = filteredLogs.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const systemAlerts = useMemo(() => {
    const list: Array<{ tone: 'warn' | 'info'; title: string; detail: string }> = [];
    const suspended = profiles.filter((p) => p.accountStatus === 'suspended').length;
    const restricted = profiles.filter((p) => p.accountStatus === 'restricted').length;
    const staleActive = subscriptions.filter(
      (s) => s.status === 'active' && !isSubscriptionCurrentlyActive(s)
    ).length;
    const abandoned = sessions.filter((s) => s.status === 'abandoned').length;

    if (suspended > 0) {
      list.push({
        tone: 'warn',
        title: t('Comptes suspendus', 'Suspended accounts'),
        detail: t(
          `${suspended} compte(s) sont actuellement au statut « suspended ».`,
          `${suspended} account(s) are currently suspended.`
        ),
      });
    }
    if (restricted > 0) {
      list.push({
        tone: 'warn',
        title: t('Comptes restreints', 'Restricted accounts'),
        detail: t(
          `${restricted} compte(s) ont des accès restreints.`,
          `${restricted} account(s) have restricted access.`
        ),
      });
    }
    if (staleActive > 0) {
      list.push({
        tone: 'warn',
        title: t('Abonnements actifs expirés', 'Expired active subscriptions'),
        detail: t(
          `${staleActive} abonnement(s) portent le statut « active » mais ont dépassé expires_at.`,
          `${staleActive} subscription(s) carry status active past expires_at.`
        ),
      });
    }
    if (abandoned > 0) {
      list.push({
        tone: 'info',
        title: t('Sessions abandonnées', 'Abandoned sessions'),
        detail: t(
          `${abandoned} session(s) d’examen ont été interrompues ou abandonnées.`,
          `${abandoned} exam session(s) were interrupted or abandoned.`
        ),
      });
    }
    if (configStatus && !configStatus.serverAdminConfigured) {
      list.push({
        tone: 'warn',
        title: t('Variable serveur SUPABASE_SERVICE_ROLE_KEY absente', 'Missing SUPABASE_SERVICE_ROLE_KEY'),
        detail: t(
          'Les actions privilégiées Super Administrateur renvoient HTTP 503 tant que cette clé serveur n’est pas définie.',
          'Privileged Super Admin actions return HTTP 503 until this server key is configured.'
        ),
      });
    }
    if (configStatus && !configStatus.paymentProviderConfigured) {
      list.push({
        tone: 'info',
        title: t('Paiement en ligne inactif', 'Online payment inactive'),
        detail: t(
          'Aucun prestataire de paiement réel n’est connecté. Les routes /api/payments/* restent désactivées.',
          'No real payment provider is connected. /api/payments/* routes remain inactive.'
        ),
      });
    }
    return list;
  }, [profiles, subscriptions, sessions, configStatus, t]);

  return (
    <AppShell
      variant="admin"
      breadcrumb={t('Super administration / Sécurité et journaux', 'Super Admin / Security & Logs')}
      sectionTitle={t('Sécurité et journaux d’audit', 'Security & Audit Logs')}
      action={
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg bg-[#F1F5F9] p-1">
            <button
              type="button"
              onClick={() => setTab('all')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                tab === 'all' ? 'bg-white text-[#0B162C] shadow-xs' : 'text-[#475569]'
              }`}
            >
              {t('Journal complet', 'Full log')}
            </button>
            <button
              type="button"
              onClick={() => setTab('roles')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                tab === 'roles' ? 'bg-white text-[#0B162C] shadow-xs' : 'text-[#475569]'
              }`}
            >
              {t('Rôles & sécurité', 'Roles & security')}
            </button>
            <button
              type="button"
              onClick={() => setTab('alerts')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                tab === 'alerts' ? 'bg-white text-[#0B162C] shadow-xs' : 'text-[#475569]'
              }`}
            >
              {t('Alertes système', 'System alerts')}
              {systemAlerts.length > 0 ? ` (${systemAlerts.length})` : ''}
            </button>
          </div>
          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD3E1] bg-white px-3 py-1.5 text-xs font-medium text-[#0B162C] hover:bg-[#F4F6FA] disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>{t('Actualiser', 'Refresh')}</span>
          </button>
        </div>
      }
    >
      {loadError ? (
        <ErrorState
          title={t('Impossible de charger les journaux d’audit', 'Unable to load audit logs')}
          message={loadError}
          onRetry={loadData}
          retrying={loading}
        />
      ) : null}

      {tab === 'alerts' ? (
        loading ? (
          <div className="h-36 animate-pulse rounded-xl bg-[#E8ECF3]" />
        ) : systemAlerts.length === 0 ? (
          <EmptyState
            icon={ShieldCheck}
            title={t('Aucune alerte système active', 'No active system alerts')}
            description={t(
              'Tous les indicateurs surveillés depuis Supabase et le serveur sont nominaux.',
              'All monitored indicators from Supabase and the server are nominal.'
            )}
          />
        ) : (
          <div className="space-y-3">
            {systemAlerts.map((alert, idx) => (
              <div
                key={idx}
                className={`flex items-start gap-3 rounded-xl border px-5 py-4 text-sm ${
                  alert.tone === 'warn'
                    ? 'border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]'
                    : 'border-[#E2E7F0] bg-white text-[#334155]'
                }`}
              >
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <div className="font-semibold">{alert.title}</div>
                  <p className="mt-0.5 text-xs">{alert.detail}</p>
                </div>
              </div>
            ))}
          </div>
        )
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[240px] max-w-md">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#64748B]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t(
                  'Rechercher action, entité, acteur ou détails...',
                  'Search action, entity, actor, or details...'
                )}
                className="w-full rounded-lg border border-[#CBD3E1] bg-white pl-9 pr-3.5 py-2 text-sm text-[#0B162C]"
              />
            </div>

            <select
              value={entityFilter}
              onChange={(e) => setEntityFilter(e.target.value)}
              className="rounded-lg border border-[#CBD3E1] bg-white px-3 py-2 text-xs text-[#0B162C]"
            >
              <option value="ALL">{t('Toutes les entités', 'All entities')}</option>
              {entityTypes.map((et) => (
                <option key={et} value={et}>
                  {et}
                </option>
              ))}
            </select>

            <span className="text-xs text-[#64748B]">
              {t(
                `${filteredLogs.length} événement(s)`,
                `${filteredLogs.length} event(s)`
              )}
            </span>
          </div>

          {loading ? (
            <div className="h-44 animate-pulse rounded-xl bg-[#E8ECF3]" />
          ) : pagedLogs.length === 0 ? (
            <EmptyState
              icon={ScrollText}
              title={t('Aucun événement journalisé', 'No audit events found')}
              description={t(
                'Les actions sensibles enregistrées dans admin_activity_logs apparaîtront ici.',
                'Sensitive actions recorded in admin_activity_logs will appear here.'
              )}
            />
          ) : (
            <div className="space-y-3">
              <div className="overflow-x-auto rounded-xl border border-[#E2E7F0] bg-white">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E2E7F0] bg-[#F8FAFD] font-medium text-[#475569]">
                    <tr>
                      <th className="px-4 py-3">{t('Date', 'Date')}</th>
                      <th className="px-4 py-3">{t('Action', 'Action')}</th>
                      <th className="px-4 py-3">{t('Acteur', 'Actor')}</th>
                      <th className="px-4 py-3">{t('Entité', 'Entity')}</th>
                      <th className="px-4 py-3 text-right">{t('Détails', 'Details')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF2F7]">
                    {pagedLogs.map((entry) => {
                      const actor = entry.adminId
                        ? profileEmailById.get(entry.adminId) || `${entry.adminId.slice(0, 8)}...`
                        : '—';
                      const hasDetails =
                        entry.details && Object.keys(entry.details).length > 0;
                      const isExpanded = expandedId === entry.id;
                      return (
                        <tr key={entry.id} className="align-top">
                          <td className="px-4 py-3 font-mono text-[#64748B] whitespace-nowrap">
                            {new Date(entry.createdAt).toLocaleString(locale)}
                          </td>
                          <td className="px-4 py-3 font-medium text-[#0B162C]">
                            {entry.action}
                            {isExpanded && hasDetails ? (
                              <pre className="mt-2 max-w-xl overflow-x-auto rounded-lg border border-[#E2E7F0] bg-[#F8FAFD] p-2.5 font-mono text-[11px] text-[#334155]">
                                {JSON.stringify(entry.details, null, 2)}
                              </pre>
                            ) : null}
                          </td>
                          <td className="px-4 py-3 text-[#334155] whitespace-nowrap">{actor}</td>
                          <td className="px-4 py-3 font-mono text-[#475569] whitespace-nowrap">
                            {entry.entityType}
                            {entry.entityId ? ` · ${entry.entityId.slice(0, 8)}...` : ''}
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            {hasDetails ? (
                              <button
                                type="button"
                                onClick={() => setExpandedId(isExpanded ? null : entry.id)}
                                className="rounded-md border border-[#CBD3E1] px-2.5 py-1 text-[11px] font-medium text-[#1D56EB] hover:bg-[#EFF6FF] cursor-pointer"
                              >
                                {isExpanded ? t('Masquer', 'Hide') : t('Voir JSON', 'View JSON')}
                              </button>
                            ) : (
                              <span className="text-[#94A3B8]">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {totalPages > 1 ? (
                <div className="flex items-center justify-between text-xs text-[#475569]">
                  <span>
                    {t(`Page ${page} sur ${totalPages}`, `Page ${page} of ${totalPages}`)}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="inline-flex items-center gap-1 rounded-md border border-[#CBD3E1] bg-white px-2.5 py-1 disabled:opacity-40 cursor-pointer"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t('Précédent', 'Prev')}</span>
                    </button>
                    <button
                      type="button"
                      disabled={page >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      className="inline-flex items-center gap-1 rounded-md border border-[#CBD3E1] bg-white px-2.5 py-1 disabled:opacity-40 cursor-pointer"
                    >
                      <span>{t('Suivant', 'Next')}</span>
                      <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
          )}
        </div>
      )}
    </AppShell>
  );
}
