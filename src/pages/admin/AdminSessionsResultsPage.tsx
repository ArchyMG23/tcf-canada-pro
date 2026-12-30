import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ClipboardList,
  Search,
  RefreshCw,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Info,
} from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { EmptyState } from '../../components/shared/EmptyState';
import { ErrorState } from '../../components/shared/ErrorState';
import { StatusText } from '../../components/shared/StatusText';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import {
  listAllProfiles,
  listExamResults,
  listExamSessions,
} from '../../services/supabase/database';
import type { ExamResult, ExamSession, TcfModuleCode } from '../../types';

const PAGE_SIZE = 20;

export function AdminSessionsResultsPage() {
  const { isConfigured, isAdmin } = useAuth();
  const { lang, t } = useLanguage();
  const [tab, setTab] = useState<'sessions' | 'results'>('sessions');
  const [sessions, setSessions] = useState<ExamSession[]>([]);
  const [results, setResults] = useState<ExamResult[]>([]);
  const [profileMap, setProfileMap] = useState<Map<string, { name: string; email: string }>>(new Map());
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [moduleFilter, setModuleFilter] = useState<'ALL' | TcfModuleCode>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | ExamSession['status']>('ALL');
  const [page, setPage] = useState(1);

  const locale = lang === 'fr' ? 'fr-FR' : 'en-CA';

  const loadMonitoringData = useCallback(async () => {
    if (!isConfigured || !isAdmin) return;
    setLoading(true);
    setLoadError(null);
    const [sRes, rRes, pRes] = await Promise.all([
      listExamSessions(),
      listExamResults(),
      listAllProfiles(),
    ]);
    if (sRes.error) setSessions([]);
    else setSessions(sRes.data ?? []);
    if (rRes.error) setResults([]);
    else setResults(rRes.data ?? []);
    const map = new Map<string, { name: string; email: string }>();
    for (const p of pRes.data ?? []) {
      map.set(p.id, { name: p.fullName || p.email, email: p.email });
    }
    setProfileMap(map);
    const err = sRes.error || rRes.error;
    if (err) setLoadError(err);
    setLoading(false);
  }, [isConfigured, isAdmin]);

  useEffect(() => {
    loadMonitoringData();
  }, [loadMonitoringData]);

  useEffect(() => {
    setPage(1);
  }, [tab, search, moduleFilter, statusFilter]);

  const moduleCounts = useMemo(() => {
    const counts = { CO: 0, CE: 0, EO: 0, EE: 0 };
    for (const s of sessions) {
      counts[s.moduleCode] += 1;
    }
    return counts;
  }, [sessions]);

  const abandonedCount = useMemo(
    () => sessions.filter((s) => s.status === 'abandoned').length,
    [sessions]
  );

  const filteredSessions = useMemo(() => {
    return sessions.filter((s) => {
      if (moduleFilter !== 'ALL' && s.moduleCode !== moduleFilter) return false;
      if (statusFilter !== 'ALL' && s.status !== statusFilter) return false;
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      const cand = profileMap.get(s.userId);
      return (
        s.exerciseTitle.toLowerCase().includes(q) ||
        (cand?.name || '').toLowerCase().includes(q) ||
        (cand?.email || '').toLowerCase().includes(q) ||
        s.userId.toLowerCase().includes(q)
      );
    });
  }, [sessions, moduleFilter, statusFilter, search, profileMap]);

  const filteredResults = useMemo(() => {
    return results.filter((r) => {
      if (moduleFilter !== 'ALL' && r.moduleCode !== moduleFilter) return false;
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      const cand = profileMap.get(r.userId);
      return (
        (r.candidateName || cand?.name || '').toLowerCase().includes(q) ||
        (r.candidateEmail || cand?.email || '').toLowerCase().includes(q) ||
        r.userId.toLowerCase().includes(q)
      );
    });
  }, [results, moduleFilter, search, profileMap]);

  const activeListLength = tab === 'sessions' ? filteredSessions.length : filteredResults.length;
  const totalPages = Math.max(1, Math.ceil(activeListLength / PAGE_SIZE));
  const pagedSessions = filteredSessions.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const pagedResults = filteredResults.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  function formatSessionStatus(status: ExamSession['status']): {
    label: string;
    tone: 'success' | 'info' | 'warning';
  } {
    if (status === 'evaluated') return { label: t('Évaluée', 'Evaluated'), tone: 'success' };
    if (status === 'submitted') return { label: t('Soumise', 'Submitted'), tone: 'info' };
    if (status === 'abandoned') return { label: t('Abandonnée', 'Abandoned'), tone: 'warning' };
    return { label: t('En cours', 'In progress'), tone: 'info' };
  }

  return (
    <AppShell
      variant="admin"
      breadcrumb={t('Console d’administration / Suivi', 'Administration Console / Monitoring')}
      sectionTitle={t('Sessions et résultats', 'Sessions & Results')}
      action={
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg bg-[#F1F5F9] p-1">
            <button
              type="button"
              onClick={() => setTab('sessions')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                tab === 'sessions' ? 'bg-white text-[#0B162C] shadow-xs' : 'text-[#475569]'
              }`}
            >
              {t('Sessions', 'Sessions')}
            </button>
            <button
              type="button"
              onClick={() => setTab('results')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                tab === 'results' ? 'bg-white text-[#0B162C] shadow-xs' : 'text-[#475569]'
              }`}
            >
              {t('Résultats', 'Results')}
            </button>
          </div>
          <button
            type="button"
            onClick={loadMonitoringData}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD3E1] bg-white px-3 py-1.5 text-xs font-medium text-[#0B162C] hover:bg-[#F4F6FA] disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>{t('Actualiser', 'Refresh')}</span>
          </button>
        </div>
      }
    >
      {/* Module Counts Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {(['CO', 'CE', 'EO', 'EE'] as const).map((mod) => (
          <button
            key={mod}
            type="button"
            onClick={() => setModuleFilter(moduleFilter === mod ? 'ALL' : mod)}
            className={`rounded-xl border px-4 py-3 text-left transition-colors cursor-pointer ${
              moduleFilter === mod
                ? 'border-[#1D56EB] bg-[#EFF6FF]'
                : 'border-[#E2E7F0] bg-white hover:border-[#CBD3E1]'
            }`}
          >
            <div className="font-mono text-xs text-[#64748B]">{mod}</div>
            <div className="mt-0.5 font-mono text-lg font-semibold text-[#0B162C]">
              {moduleCounts[mod]}
            </div>
          </button>
        ))}
        <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3">
          <div className="flex items-center gap-1 text-xs text-[#92400E]">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{t('Abandonnées', 'Abandoned')}</span>
          </div>
          <div className="mt-0.5 font-mono text-lg font-semibold text-[#92400E]">
            {abandonedCount}
          </div>
        </div>
      </div>

      {/* Estimate vs Official Disclaimer */}
      <div className="flex items-start gap-2.5 rounded-lg border border-[#E2E7F0] bg-[#F8FAFD] px-4 py-2.5 text-xs text-[#334155]">
        <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#1D56EB]" aria-hidden="true" />
        <span>
          {t(
            'Les scores affichés sur TCF Canada Pro constituent des estimations pédagogiques (is_official = false) et ne remplacent jamais les résultats officiels délivrés par France Éducation International.',
            'Scores shown on TCF Canada Pro are pedagogical estimates (is_official = false) and never replace official results issued by France Éducation International.'
          )}
        </span>
      </div>

      {/* Filters */}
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
              'Rechercher candidat, courriel ou exercice...',
              'Search candidate, email, or exercise...'
            )}
            className="w-full rounded-lg border border-[#CBD3E1] bg-white pl-9 pr-3.5 py-2 text-sm text-[#0B162C]"
          />
        </div>

        <select
          value={moduleFilter}
          onChange={(e) => setModuleFilter(e.target.value as typeof moduleFilter)}
          className="rounded-lg border border-[#CBD3E1] bg-white px-3 py-2 text-xs text-[#0B162C]"
        >
          <option value="ALL">{t('Tous les modules', 'All modules')}</option>
          <option value="CO">CO</option>
          <option value="CE">CE</option>
          <option value="EO">EO</option>
          <option value="EE">EE</option>
        </select>

        {tab === 'sessions' ? (
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
            className="rounded-lg border border-[#CBD3E1] bg-white px-3 py-2 text-xs text-[#0B162C]"
          >
            <option value="ALL">{t('Tous les statuts', 'All statuses')}</option>
            <option value="in_progress">{t('En cours', 'In progress')}</option>
            <option value="submitted">{t('Soumise', 'Submitted')}</option>
            <option value="evaluated">{t('Évaluée', 'Evaluated')}</option>
            <option value="abandoned">{t('Abandonnée', 'Abandoned')}</option>
          </select>
        ) : null}

        <span className="text-xs text-[#64748B]">
          {t(`${activeListLength} entrée(s)`, `${activeListLength} entry(ies)`)}
        </span>
      </div>

      {loading ? (
        <div className="h-40 animate-pulse rounded-xl bg-[#E8ECF3]" />
      ) : loadError ? (
        <ErrorState
          title={t(
            'Impossible de charger les sessions et résultats',
            'Unable to load sessions and results'
          )}
          message={loadError}
          onRetry={loadMonitoringData}
          retrying={loading}
        />
      ) : tab === 'sessions' ? (
        pagedSessions.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            title={t('Aucune session trouvée', 'No examination sessions found')}
            description={t(
              'Les sessions actives, soumises et abandonnées sur CO, CE, EO et EE apparaîtront ici.',
              'Active, submitted, and abandoned candidate sessions across CO, CE, EO, and EE will appear here.'
            )}
          />
        ) : (
          <div className="space-y-3">
            <div className="overflow-x-auto rounded-xl border border-[#E2E7F0] bg-white">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#E2E7F0] bg-[#F8FAFD] text-xs font-medium text-[#475569]">
                  <tr>
                    <th className="px-5 py-3">{t('Candidat', 'Candidate')}</th>
                    <th className="px-5 py-3">{t('Épreuve', 'Module')}</th>
                    <th className="px-5 py-3">{t('Exercice', 'Exercise')}</th>
                    <th className="px-5 py-3">{t('Statut', 'Status')}</th>
                    <th className="px-5 py-3">{t('Démarrée le', 'Started')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF2F7]">
                  {pagedSessions.map((s) => {
                    const cand = profileMap.get(s.userId);
                    const st = formatSessionStatus(s.status);
                    return (
                      <tr key={s.id}>
                        <td className="px-5 py-3 text-xs text-[#475569]">
                          {cand?.name || `${s.userId.slice(0, 8)}...`}
                        </td>
                        <td className="px-5 py-3 font-mono text-xs text-[#475569]">{s.moduleCode}</td>
                        <td className="px-5 py-3 font-medium text-[#0B162C]">
                          {s.exerciseTitle || '—'}
                        </td>
                        <td className="px-5 py-3">
                          <StatusText tone={st.tone} label={st.label} />
                        </td>
                        <td className="px-5 py-3 font-mono text-xs text-[#64748B]">
                          {new Date(s.startedAt).toLocaleString(locale)}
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
                  {t(`Page ${page} / ${totalPages}`, `Page ${page} / ${totalPages}`)}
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
        )
      ) : pagedResults.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title={t('Aucun résultat trouvé', 'No evaluation results found')}
          description={t(
            'Les scores évalués et les retours des correcteurs apparaîtront ici dès leur enregistrement.',
            'Evaluated candidate scores and evaluator feedback will appear here once stored.'
          )}
        />
      ) : (
        <div className="space-y-3">
          <div className="overflow-x-auto rounded-xl border border-[#E2E7F0] bg-white">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E2E7F0] bg-[#F8FAFD] text-xs font-medium text-[#475569]">
                <tr>
                  <th className="px-5 py-3">{t('Candidat', 'Candidate')}</th>
                  <th className="px-5 py-3">{t('Épreuve', 'Module')}</th>
                  <th className="px-5 py-3 text-right">{t('Score', 'Score')}</th>
                  <th className="px-5 py-3">{t('Type', 'Type')}</th>
                  <th className="px-5 py-3">{t('Date', 'Date')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2F7]">
                {pagedResults.map((r) => {
                  const cand = profileMap.get(r.userId);
                  return (
                    <tr key={r.id}>
                      <td className="px-5 py-3 font-medium text-[#0B162C]">
                        {r.candidateName || cand?.name || `${r.userId.slice(0, 8)}...`}
                      </td>
                      <td className="px-5 py-3 font-mono text-xs text-[#475569]">{r.moduleCode}</td>
                      <td className="px-5 py-3 text-right font-mono tabular-nums text-[#0B162C]">
                        {r.scoreValue !== null && r.scoreScaleMax !== null
                          ? `${r.scoreValue} / ${r.scoreScaleMax}`
                          : '—'}
                      </td>
                      <td className="px-5 py-3">
                        <StatusText
                          tone={r.isOfficialResult ? 'success' : 'info'}
                          label={
                            r.isOfficialResult
                              ? t('Officiel', 'Official')
                              : t('Estimation', 'Estimate')
                          }
                        />
                      </td>
                      <td className="px-5 py-3 font-mono text-xs text-[#64748B]">
                        {new Date(r.date).toLocaleDateString(locale)}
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
                {t(`Page ${page} / ${totalPages}`, `Page ${page} / ${totalPages}`)}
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
    </AppShell>
  );
}
