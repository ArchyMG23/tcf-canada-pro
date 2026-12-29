import { useState } from 'react';
import { Search, FolderOpen, Layers, Clock, FileText } from 'lucide-react';
import { EmptyState } from '../../components/shared/EmptyState';
import { useLanguage } from '../../context/LanguageContext';
import type { Exercise, ExerciseSeries } from '../../types';

interface ModuleLibraryViewProps {
  moduleName: string;
  series: ExerciseSeries[];
  exercises: Exercise[];
  onSelectExercise: (exercise: Exercise, mode: 'training' | 'exam') => void;
  onOpenEmptyWorkspace: (mode: 'training' | 'exam') => void;
  taskFilter?: 1 | 2 | 3 | 'ALL';
  referenceSpecLabel?: string;
}

export function ModuleLibraryView({
  moduleName,
  series,
  exercises,
  onSelectExercise,
  onOpenEmptyWorkspace,
  taskFilter = 'ALL',
  referenceSpecLabel,
}: ModuleLibraryViewProps) {
  const { t } = useLanguage();
  const [query, setQuery] = useState('');
  const [selectedSeriesId, setSelectedSeriesId] = useState<string>('ALL');

  const filteredExercises = exercises.filter((ex) => {
    if (taskFilter !== 'ALL' && ex.taskNumber !== taskFilter) return false;
    if (selectedSeriesId !== 'ALL' && ex.seriesId !== selectedSeriesId) return false;
    if (query.trim()) {
      const q = query.toLowerCase();
      return (
        ex.title.toLowerCase().includes(q) || ex.instructions.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const filteredSeries = series.filter((s) => {
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return s.title.toLowerCase().includes(q) || (s.description || '').toLowerCase().includes(q);
  });

  return (
    <div className="space-y-5">
      {referenceSpecLabel ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E2E7F0] bg-white px-4 py-3 text-xs text-[#334155]">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-[#1D56EB] shrink-0" aria-hidden="true" />
            <span>{referenceSpecLabel}</span>
          </div>
          <span className="font-mono text-[11px] text-[#64748B]">
            {t(
              `${series.length} série(s) disponible(s) · ${exercises.length} sujet(s)`,
              `${series.length} series available · ${exercises.length} prompt(s)`
            )}
          </span>
        </div>
      ) : null}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#64748B]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t(
              `Rechercher une série ou un sujet (${moduleName})...`,
              `Search ${moduleName} series or prompts...`
            )}
            className="w-full rounded-lg border border-[#CBD3E1] bg-white pl-9 pr-3.5 py-2 text-sm text-[#0B162C] placeholder:text-[#94A3B8] focus:border-[#2563EB] focus:outline-none"
          />
        </div>

        <select
          aria-label={t('Filtrer par série d’exercices', 'Filter by exercise series')}
          value={selectedSeriesId}
          onChange={(e) => setSelectedSeriesId(e.target.value)}
          className="rounded-lg border border-[#CBD3E1] bg-white px-3.5 py-2 text-sm text-[#0B162C] focus:border-[#2563EB] focus:outline-none"
        >
          <option value="ALL">{t('Toutes les séries', 'All series')}</option>
          {series.map((s) => (
            <option key={s.id} value={s.id}>
              {s.title}
            </option>
          ))}
        </select>
      </div>

      {/* Real Series Section (only when Supabase returns series) */}
      {filteredSeries.length > 0 ? (
        <div className="space-y-2.5">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">
            {t('Séries disponibles', 'Available Series')} ({filteredSeries.length})
          </h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filteredSeries.map((s) => {
              const isSelected = selectedSeriesId === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSelectedSeriesId(isSelected ? 'ALL' : s.id)}
                  className={`text-left rounded-xl border p-4 transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-[#1D56EB] bg-[#EFF6FF]'
                      : 'border-[#E2E7F0] bg-white hover:border-[#2563EB]'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] font-mono text-[#64748B]">
                    <span>{s.moduleCode}</span>
                    <span>
                      {t(`${s.exerciseCount} exercice(s)`, `${s.exerciseCount} item(s)`)}
                    </span>
                  </div>
                  <div className="mt-1.5 font-display text-sm font-semibold text-[#0B162C] truncate">
                    {s.title}
                  </div>
                  {s.description ? (
                    <p className="mt-1 text-xs text-[#475569] line-clamp-2">{s.description}</p>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* Exercises / Prompts List */}
      {filteredExercises.length === 0 ? (
        <EmptyState
          icon={FolderOpen}
          title={t(
            `Aucun contenu publié en ${moduleName}`,
            `No published ${moduleName} content available`
          )}
          description={t(
            'Aucun sujet, audio, document, image ou corrigé fictif n’est inséré dans l’application. Dès que les administrateurs publient des séries dans Supabase, elles s’affichent automatiquement ici.',
            'No mock prompts, audio, documents, images, or corrections are seeded. Once administrators publish series in Supabase, they appear here automatically.'
          )}
          action={
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => onOpenEmptyWorkspace('training')}
                className="rounded-lg border border-[#CBD3E1] bg-white px-4 py-2 text-xs sm:text-sm font-medium text-[#0B162C] hover:bg-[#F4F6FA] transition-colors cursor-pointer"
              >
                {t('Ouvrir l’espace d’entraînement', 'Open Training Workspace')}
              </button>
              <button
                type="button"
                onClick={() => onOpenEmptyWorkspace('exam')}
                className="rounded-lg bg-[#1D56EB] px-4 py-2 text-xs sm:text-sm font-medium text-white hover:bg-[#1746C4] transition-colors cursor-pointer"
              >
                {t('Ouvrir l’interface d’examen', 'Open Exam Interface')}
              </button>
            </div>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredExercises.map((ex) => (
            <div
              key={ex.id}
              className="flex flex-col justify-between rounded-xl border border-[#E2E7F0] bg-white p-5 hover:border-[#2563EB] transition-colors"
            >
              <div>
                <div className="flex items-center justify-between text-xs text-[#64748B] font-mono">
                  <span>{ex.moduleCode}</span>
                  <span>
                    {ex.taskNumber
                      ? t(`Tâche ${ex.taskNumber}`, `Task ${ex.taskNumber}`)
                      : t('Série d’examen', 'Exam series')}
                  </span>
                </div>
                <h3 className="mt-2 font-display text-base font-semibold text-[#0B162C]">
                  {ex.title}
                </h3>
                <p className="mt-1.5 text-xs text-[#475569] line-clamp-2">
                  {ex.instructions ||
                    t(
                      'Les consignes s’affichent à l’ouverture.',
                      'Instructions loaded upon opening.'
                    )}
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] text-[#64748B] font-mono">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3 h-3" aria-hidden="true" />
                    {ex.durationSeconds
                      ? `${Math.round(ex.durationSeconds / 60)} min`
                      : t('Libre', 'Untimed')}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <FileText className="w-3 h-3" aria-hidden="true" />
                    {ex.questions.length} q.
                  </span>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2 pt-3 border-t border-[#EEF2F7]">
                <button
                  type="button"
                  onClick={() => onSelectExercise(ex, 'training')}
                  className="rounded-lg border border-[#CBD3E1] bg-white px-3 py-1.5 text-xs font-medium text-[#0B162C] hover:bg-[#F4F6FA] cursor-pointer transition-colors"
                >
                  {t('Entraînement', 'Training')}
                </button>
                <button
                  type="button"
                  onClick={() => onSelectExercise(ex, 'exam')}
                  className="rounded-lg bg-[#1D56EB] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#1746C4] cursor-pointer transition-colors"
                >
                  {t('Examen', 'Exam')}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
