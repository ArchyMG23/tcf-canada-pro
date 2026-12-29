import { useCallback, useEffect, useState } from 'react';
import { Award, Info } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { EmptyState } from '../../components/shared/EmptyState';
import { ErrorState } from '../../components/shared/ErrorState';
import { StatusText } from '../../components/shared/StatusText';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { listExamResults } from '../../services/supabase/database';
import type { ExamResult, TcfModuleCode } from '../../types';

export function ResultsHistoryPage() {
  const { user, profile, isConfigured } = useAuth();
  const { lang, t } = useLanguage();
  const [filterModule, setFilterModule] = useState<'ALL' | TcfModuleCode>('ALL');
  const [results, setResults] = useState<ExamResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedResult, setSelectedResult] = useState<ExamResult | null>(null);

  const locale = lang === 'fr' ? 'fr-FR' : 'en-CA';

  const loadResults = useCallback(async () => {
    if (!isConfigured || !user) return;
    setLoading(true);
    setLoadError(null);
    const res = await listExamResults(user.id);
    if (res.error) {
      setResults([]);
      setLoadError(res.error);
    } else {
      setResults(res.data ?? []);
    }
    setLoading(false);
  }, [isConfigured, user]);

  useEffect(() => {
    if (!isConfigured || !user) return;
    let mounted = true;
    setLoading(true);
    setLoadError(null);
    listExamResults(user.id).then((res) => {
      if (!mounted) return;
      if (res.error) {
        setResults([]);
        setLoadError(res.error);
      } else {
        setResults(res.data ?? []);
      }
      setLoading(false);
    });
    return () => {
      mounted = false;
    };
  }, [isConfigured, user]);

  const filtered =
    filterModule === 'ALL' ? results : results.filter((r) => r.moduleCode === filterModule);

  return (
    <AppShell
      variant="candidate"
      breadcrumb={t('Espace candidat / Évaluations', 'Candidate Space / Evaluation')}
      sectionTitle={t('Historique des résultats', 'Results History')}
    >
      {/* Clear distinction notice */}
      <div className="flex items-start gap-3 rounded-lg border border-[#CBD3E1] bg-white px-4 py-3 text-xs text-[#334155]">
        <Info className="w-4 h-4 shrink-0 text-[#2563EB] mt-0.5" aria-hidden="true" />
        <p>
          {t(
            'Estimations d’entraînement vs résultats officiels : les scores affichés sur TCF CANADA PRO sont des estimations pédagogiques et n’utilisent pas les formules de conversion propriétaires de France Éducation International. Seules les attestations délivrées par FEI sont officielles.',
            'Platform estimates vs. official TCF results: Scores recorded inside TCF CANADA PRO are preparation estimates only and do not apply proprietary FEI conversion formulas. Official TCF Canada results and certificates are issued exclusively by France Éducation International.'
          )}
        </p>
      </div>

      {/* Candidate header summary */}
      <div className="grid grid-cols-1 gap-4 rounded-xl border border-[#E2E7F0] bg-white p-5 sm:grid-cols-3">
        <div>
          <div className="text-xs text-[#64748B]">{t('Candidat', 'Candidate')}</div>
          <div className="mt-1 text-sm font-semibold text-[#0B162C]">
            {profile?.fullName || user?.email || t('Non connecté', 'Not signed in')}
          </div>
        </div>
        <div>
          <div className="text-xs text-[#64748B]">
            {t('Évaluations enregistrées', 'Recorded Evaluations')}
          </div>
          <div className="mt-1 font-mono tabular-nums text-sm font-semibold text-[#0B162C]">
            {isConfigured && user ? results.length : '—'}
          </div>
        </div>
        <div>
          <div className="text-xs text-[#64748B]">
            {t('Filtrer par épreuve', 'Filter by Module')}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-1">
            {(['ALL', 'CO', 'CE', 'EO', 'EE'] as const).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setFilterModule(code)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                  filterModule === code
                    ? 'bg-[#0B162C] text-white'
                    : 'bg-[#F1F5F9] text-[#475569] hover:text-[#0B162C]'
                }`}
              >
                {code === 'ALL' ? t('Toutes', 'ALL') : code}
              </button>
            ))}
          </div>
        </div>
      </div>

      {loading ? (
        <div className="h-40 animate-pulse rounded-xl bg-[#E8ECF3]" />
      ) : loadError ? (
        <ErrorState
          title={t(
            'Impossible de charger votre historique de résultats',
            'Unable to load your results history'
          )}
          message={loadError}
          onRetry={loadResults}
          retrying={loading}
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Award}
          title={t('Aucun résultat enregistré', 'No examination results recorded')}
          description={t(
            'Vos scores, pourcentages, détails par compétence et commentaires de correction apparaîtront ici dès que vos sessions auront été évaluées.',
            'Your module scores, percentages, skill breakdowns, and evaluator feedback will appear here once sessions are submitted and evaluated.'
          )}
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7 overflow-x-auto rounded-xl border border-[#E2E7F0] bg-white">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E2E7F0] bg-[#F8FAFD] text-xs font-medium text-[#475569]">
                <tr>
                  <th className="px-5 py-3">{t('Épreuve', 'Module')}</th>
                  <th className="px-5 py-3">{t('Date', 'Date')}</th>
                  <th className="px-5 py-3 text-right">{t('Score', 'Score')}</th>
                  <th className="px-5 py-3 text-right">%</th>
                  <th className="px-5 py-3">{t('Origine', 'Origin')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2F7]">
                {filtered.map((row) => (
                  <tr
                    key={row.id}
                    onClick={() => setSelectedResult(row)}
                    className={`cursor-pointer hover:bg-[#F8FAFD] transition-colors ${
                      selectedResult?.id === row.id ? 'bg-[#EFF6FF]' : ''
                    }`}
                  >
                    <td className="px-5 py-3 font-semibold text-[#0B162C]">{row.moduleCode}</td>
                    <td className="px-5 py-3 font-mono text-xs text-[#475569]">
                      {new Date(row.date).toLocaleDateString(locale)}
                    </td>
                    <td className="px-5 py-3 text-right font-mono tabular-nums text-[#0B162C]">
                      {row.scoreValue !== null && row.scoreScaleMax !== null
                        ? `${row.scoreValue} / ${row.scoreScaleMax}`
                        : '—'}
                    </td>
                    <td className="px-5 py-3 text-right font-mono tabular-nums text-[#475569]">
                      {row.percentage !== null ? `${row.percentage}%` : '—'}
                    </td>
                    <td className="px-5 py-3">
                      <StatusText
                        tone={row.isOfficialResult ? 'success' : 'info'}
                        label={
                          row.isOfficialResult
                            ? t('Officiel', 'Official')
                            : t('Estimation', 'Estimate')
                        }
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="lg:col-span-5 rounded-xl border border-[#E2E7F0] bg-white p-6">
            {selectedResult ? (
              <div className="space-y-4">
                <div>
                  <div className="text-xs text-[#64748B]">
                    {selectedResult.moduleCode} · {new Date(selectedResult.date).toLocaleString(locale)}
                  </div>
                  <h3 className="mt-1 font-display text-lg font-semibold text-[#0B162C]">
                    {t('Détail de l’évaluation', 'Evaluation Breakdown')}
                  </h3>
                </div>
                {selectedResult.skills.length > 0 ? (
                  <ul className="divide-y divide-[#EEF2F7] border-y border-[#EEF2F7]">
                    {selectedResult.skills.map((skill) => (
                      <li
                        key={skill.skillLabel}
                        className="flex items-center justify-between py-2.5 text-sm"
                      >
                        <span className="text-[#334155]">{skill.skillLabel}</span>
                        <span className="font-mono tabular-nums text-[#0B162C]">
                          {skill.scoreLabel}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : null}
                <div>
                  <h4 className="text-xs font-medium text-[#64748B]">
                    {t('Commentaires d’évaluation', 'Evaluation Feedback')}
                  </h4>
                  <p className="mt-1.5 text-sm text-[#334155] leading-relaxed">
                    {selectedResult.feedback ||
                      t(
                        'Aucun commentaire n’est associé à cette évaluation.',
                        'No feedback notes attached to this evaluation.'
                      )}
                  </p>
                </div>
              </div>
            ) : (
              <p className="text-sm text-[#64748B]">
                {t(
                  'Sélectionnez une ligne pour consulter le détail par compétence et les commentaires.',
                  'Select any row to inspect skill breakdown and evaluation feedback.'
                )}
              </p>
            )}
          </div>
        </div>
      )}
    </AppShell>
  );
}
