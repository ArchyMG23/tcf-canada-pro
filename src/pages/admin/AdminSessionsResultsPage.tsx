import { useCallback, useEffect, useState } from 'react';
import { ClipboardList } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { EmptyState } from '../../components/shared/EmptyState';
import { ErrorState } from '../../components/shared/ErrorState';
import { StatusText } from '../../components/shared/StatusText';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { listExamResults, listExamSessions } from '../../services/supabase/database';
import type { ExamResult, ExamSession } from '../../types';

export function AdminSessionsResultsPage() {
  const { isConfigured, isAdmin } = useAuth();
  const { lang, t } = useLanguage();
  const [tab, setTab] = useState<'sessions' | 'results'>('sessions');
  const [sessions, setSessions] = useState<ExamSession[]>([]);
  const [results, setResults] = useState<ExamResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const locale = lang === 'fr' ? 'fr-FR' : 'en-CA';

  const loadMonitoringData = useCallback(async () => {
    if (!isConfigured || !isAdmin) return;
    setLoading(true);
    setLoadError(null);
    const [sRes, rRes] = await Promise.all([listExamSessions(), listExamResults()]);
    if (sRes.error) setSessions([]);
    else if (sRes.data) setSessions(sRes.data);
    if (rRes.error) setResults([]);
    else if (rRes.data) setResults(rRes.data);
    const err = sRes.error || rRes.error;
    if (err) setLoadError(err);
    setLoading(false);
  }, [isConfigured, isAdmin]);

  useEffect(() => {
    if (!isConfigured || !isAdmin) return;
    let mounted = true;
    setLoading(true);
    setLoadError(null);
    Promise.all([listExamSessions(), listExamResults()]).then(([sRes, rRes]) => {
      if (!mounted) return;
      if (sRes.error) setSessions([]);
      else if (sRes.data) setSessions(sRes.data);
      if (rRes.error) setResults([]);
      else if (rRes.data) setResults(rRes.data);
      const err = sRes.error || rRes.error;
      if (err) setLoadError(err);
      setLoading(false);
    });
    return () => {
      mounted = false;
    };
  }, [isConfigured, isAdmin]);

  function formatSessionStatus(status: ExamSession['status']): string {
    if (status === 'evaluated') return t('Évaluée', 'Evaluated');
    if (status === 'submitted') return t('Soumise', 'Submitted');
    if (status === 'abandoned') return t('Abandonnée', 'Abandoned');
    return t('En cours', 'In progress');
  }

  return (
    <AppShell
      variant="admin"
      breadcrumb={t('Console d’administration / Suivi', 'Administration Console / Monitoring')}
      sectionTitle={t('Sessions et résultats', 'Sessions & Results')}
      action={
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
      }
    >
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
        sessions.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            title={t('Aucune session enregistrée', 'No candidate examination sessions recorded')}
            description={t(
              'Les sessions actives et soumises sur CO, CE, EO et EE apparaîtront ici dès que la base sera connectée.',
              'Active and submitted candidate examination sessions across CO, CE, EO, and EE will appear here once connected.'
            )}
          />
        ) : (
          <div className="overflow-x-auto rounded-xl border border-[#E2E7F0] bg-white">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E2E7F0] bg-[#F8FAFD] text-xs font-medium text-[#475569]">
                <tr>
                  <th className="px-5 py-3">{t('Épreuve', 'Module')}</th>
                  <th className="px-5 py-3">{t('Exercice', 'Exercise')}</th>
                  <th className="px-5 py-3">{t('Statut', 'Status')}</th>
                  <th className="px-5 py-3">{t('Démarrée le', 'Started')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2F7]">
                {sessions.map((s) => (
                  <tr key={s.id}>
                    <td className="px-5 py-3 font-mono text-xs text-[#475569]">{s.moduleCode}</td>
                    <td className="px-5 py-3 font-medium text-[#0B162C]">{s.exerciseTitle}</td>
                    <td className="px-5 py-3">
                      <StatusText
                        tone={s.status === 'evaluated' ? 'success' : 'info'}
                        label={formatSessionStatus(s.status)}
                      />
                    </td>
                    <td className="px-5 py-3 font-mono text-xs text-[#64748B]">
                      {new Date(s.startedAt).toLocaleString(locale)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : results.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title={t('Aucun résultat disponible', 'No evaluation results available')}
          description={t(
            'Les scores évalués et les retours des correcteurs apparaîtront ici dès leur enregistrement.',
            'Evaluated candidate scores and evaluator feedback will appear here once stored.'
          )}
        />
      ) : (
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
              {results.map((r) => (
                <tr key={r.id}>
                  <td className="px-5 py-3 font-medium text-[#0B162C]">{r.candidateName}</td>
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
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AppShell>
  );
}
