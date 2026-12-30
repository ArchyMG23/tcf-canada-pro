import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  FolderKanban,
  AlertCircle,
  CheckCircle2,
  Trash2,
  Pencil,
  Search,
  Eye,
  EyeOff,
  ArrowUp,
  ArrowDown,
} from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { EmptyState } from '../../components/shared/EmptyState';
import { ErrorState } from '../../components/shared/ErrorState';
import { StatusText } from '../../components/shared/StatusText';
import { EO_TASK_TIMING_DEFAULTS } from '../../config/constants';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import {
  createExercise,
  createExerciseQuestion,
  createExerciseSeries,
  deleteExercise,
  deleteExerciseQuestion,
  deleteExerciseSeries,
  listExamCategories,
  listExercises,
  listExerciseSeries,
  updateExercise,
  updateExerciseQuestion,
  updateExerciseSeries,
} from '../../services/supabase/database';
import type {
  ContentStatus,
  ExamCategory,
  Exercise,
  ExerciseQuestion,
  ExerciseSeries,
  TcfModuleCode,
} from '../../types';

type ManagerTab = 'categories' | 'series' | 'exercises' | 'questions';

export function AdminContentManagerPage() {
  const { isConfigured, isAdmin } = useAuth();
  const { t } = useLanguage();
  const [tab, setTab] = useState<ManagerTab>('exercises');
  const [categories, setCategories] = useState<ExamCategory[]>([]);
  const [series, setSeries] = useState<ExerciseSeries[]>([]);
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState('');
  const [moduleFilter, setModuleFilter] = useState<'ALL' | TcfModuleCode>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | ContentStatus>('ALL');

  const [notice, setNotice] = useState<{ tone: 'ok' | 'warn'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [previewExerciseId, setPreviewExerciseId] = useState<string | null>(null);

  // Series form state
  const [editingSeriesId, setEditingSeriesId] = useState<string | null>(null);
  const [seriesModule, setSeriesModule] = useState<TcfModuleCode>('CO');
  const [seriesCategoryId, setSeriesCategoryId] = useState('');
  const [seriesTitle, setSeriesTitle] = useState('');
  const [seriesDescription, setSeriesDescription] = useState('');
  const [seriesDisplayOrder, setSeriesDisplayOrder] = useState('1');
  const [seriesStatus, setSeriesStatus] = useState<ContentStatus>('draft');

  // Exercise form state (strictly real `exercises` / `exercise_sections` / `exercise_media` columns)
  const [editingExerciseId, setEditingExerciseId] = useState<string | null>(null);
  const [moduleCode, setModuleCode] = useState<TcfModuleCode>('CO');
  const [exerciseSeriesId, setExerciseSeriesId] = useState('');
  const [title, setTitle] = useState('');
  const [instructions, setInstructions] = useState('');
  const [description, setDescription] = useState('');
  const [taskNumber, setTaskNumber] = useState<'none' | '1' | '2' | '3'>('none');
  const [exerciseDisplayOrder, setExerciseDisplayOrder] = useState('1');
  const [durationSeconds, setDurationSeconds] = useState('');
  const [preparationSeconds, setPreparationSeconds] = useState('');
  const [audioUrl, setAudioUrl] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [documentUrl, setDocumentUrl] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [status, setStatus] = useState<ContentStatus>('draft');

  // Question form state (supports QCM for CO/CE AND open-ended for EO/EE)
  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(null);
  const [qExerciseId, setQExerciseId] = useState('');
  const [qSortOrder, setQSortOrder] = useState('1');
  const [qPrompt, setQPrompt] = useState('');
  const [qInstructions, setQInstructions] = useState('');
  const [qPoints, setQPoints] = useState('1');
  const [qOptA, setQOptA] = useState('');
  const [qOptB, setQOptB] = useState('');
  const [qOptC, setQOptC] = useState('');
  const [qOptD, setQOptD] = useState('');
  const [qCorrect, setQCorrect] = useState<'A' | 'B' | 'C' | 'D'>('A');
  const [qAudioUrl, setQAudioUrl] = useState('');
  const [qImageUrl, setQImageUrl] = useState('');
  const [qDocumentUrl, setQDocumentUrl] = useState('');

  const refreshAll = useCallback(async () => {
    if (!isConfigured || !isAdmin) return;
    setLoading(true);
    setLoadError(null);
    const [cRes, sRes, eRes] = await Promise.all([
      listExamCategories(),
      listExerciseSeries(undefined, false),
      listExercises(undefined, false),
    ]);
    if (cRes.data) setCategories(cRes.data);
    if (sRes.data) setSeries(sRes.data);
    if (eRes.data) setExercises(eRes.data);
    const err = cRes.error || sRes.error || eRes.error;
    if (err) setLoadError(err);
    setLoading(false);
  }, [isConfigured, isAdmin]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  function handleModuleOrTaskChange(nextMod: TcfModuleCode, nextTask: 'none' | '1' | '2' | '3') {
    setModuleCode(nextMod);
    setTaskNumber(nextTask);
    if (nextTask !== 'none' && nextMod === 'EO') {
      const taskNum = Number(nextTask) as 1 | 2 | 3;
      setPreparationSeconds(String(EO_TASK_TIMING_DEFAULTS[taskNum].prepSeconds));
      setDurationSeconds(String(EO_TASK_TIMING_DEFAULTS[taskNum].responseSeconds));
    }
  }

  function resetSeriesForm() {
    setEditingSeriesId(null);
    setSeriesTitle('');
    setSeriesDescription('');
    setSeriesCategoryId('');
    setSeriesDisplayOrder('1');
    setSeriesStatus('draft');
  }

  function resetExerciseForm() {
    setEditingExerciseId(null);
    setExerciseSeriesId('');
    setTitle('');
    setInstructions('');
    setDescription('');
    setTaskNumber('none');
    setExerciseDisplayOrder('1');
    setDurationSeconds('');
    setPreparationSeconds('');
    setAudioUrl('');
    setImageUrl('');
    setDocumentUrl('');
    setVideoUrl('');
    setStatus('draft');
  }

  function resetQuestionForm() {
    setEditingQuestionId(null);
    setQPrompt('');
    setQInstructions('');
    setQPoints('1');
    setQOptA('');
    setQOptB('');
    setQOptC('');
    setQOptD('');
    setQAudioUrl('');
    setQImageUrl('');
    setQDocumentUrl('');
  }

  async function handleSubmitSeries(e: FormEvent) {
    e.preventDefault();
    setNotice(null);
    if (!isAdmin) return;
    setBusy(true);
    const displayOrder = Math.max(1, Number(seriesDisplayOrder) || 1);
    const res = editingSeriesId
      ? await updateExerciseSeries(editingSeriesId, {
          moduleCode: seriesModule,
          categoryId: seriesCategoryId || null,
          title: seriesTitle,
          description: seriesDescription || null,
          displayOrder,
          status: seriesStatus,
        })
      : await createExerciseSeries({
          moduleCode: seriesModule,
          categoryId: seriesCategoryId || null,
          title: seriesTitle,
          description: seriesDescription || null,
          displayOrder,
          status: seriesStatus,
        });
    setBusy(false);

    if (res.error) {
      setNotice({ tone: 'warn', text: res.error });
      return;
    }
    setNotice({
      tone: 'ok',
      text: editingSeriesId
        ? t('Série mise à jour.', 'Series updated.')
        : t('Série créée dans Supabase.', 'Series created in Supabase.'),
    });
    resetSeriesForm();
    await refreshAll();
  }

  async function handleToggleSeriesPublish(row: ExerciseSeries) {
    const nextStatus: ContentStatus = row.status === 'published' ? 'unpublished' : 'published';
    setBusy(true);
    const res = await updateExerciseSeries(row.id, { status: nextStatus });
    setBusy(false);
    if (res.error) {
      setNotice({ tone: 'warn', text: res.error });
      return;
    }
    setNotice({
      tone: 'ok',
      text:
        nextStatus === 'published'
          ? t('Série publiée.', 'Series published.')
          : t('Série dépubliée.', 'Series unpublished.'),
    });
    await refreshAll();
  }

  async function handleDeleteSeries(seriesId: string) {
    setBusy(true);
    const res = await deleteExerciseSeries(seriesId);
    setBusy(false);
    setConfirmDeleteId(null);
    if (res.error) {
      setNotice({ tone: 'warn', text: res.error });
      return;
    }
    setNotice({ tone: 'ok', text: t('Série supprimée.', 'Series deleted.') });
    await refreshAll();
  }

  async function handleSubmitExercise(e: FormEvent) {
    e.preventDefault();
    setNotice(null);
    if (!isAdmin) return;

    const payload = {
      seriesId: exerciseSeriesId || null,
      moduleCode,
      taskNumber: taskNumber === 'none' ? null : (Number(taskNumber) as 1 | 2 | 3),
      title,
      instructions,
      methodology: description || null,
      status,
      displayOrder: Math.max(1, Number(exerciseDisplayOrder) || 1),
      durationSeconds: durationSeconds.trim() ? Number(durationSeconds) : null,
      preparationSeconds: preparationSeconds.trim() ? Number(preparationSeconds) : null,
      minWords: null,
      maxWords: null,
      audioUrl: audioUrl || null,
      imageUrl: imageUrl || null,
      documentUrl: documentUrl || null,
      videoUrl: videoUrl || null,
    };

    setBusy(true);
    const res = editingExerciseId
      ? await updateExercise(editingExerciseId, payload)
      : await createExercise(payload);
    setBusy(false);

    if (res.error) {
      setNotice({ tone: 'warn', text: res.error });
      return;
    }
    setNotice({
      tone: 'ok',
      text: editingExerciseId
        ? t('Exercice mis à jour.', 'Exercise updated.')
        : t('Exercice enregistré dans Supabase.', 'Exercise saved to Supabase.'),
    });
    resetExerciseForm();
    await refreshAll();
  }

  async function handleToggleExercisePublish(row: Exercise) {
    const nextStatus: ContentStatus = row.status === 'published' ? 'unpublished' : 'published';
    setBusy(true);
    const res = await updateExercise(row.id, { status: nextStatus });
    setBusy(false);
    if (res.error) {
      setNotice({ tone: 'warn', text: res.error });
      return;
    }
    setNotice({
      tone: 'ok',
      text:
        nextStatus === 'published'
          ? t('Exercice publié.', 'Exercise published.')
          : t('Exercice dépublié.', 'Exercise unpublished.'),
    });
    await refreshAll();
  }

  async function handleDeleteExercise(exerciseId: string) {
    setBusy(true);
    const res = await deleteExercise(exerciseId);
    setBusy(false);
    setConfirmDeleteId(null);
    if (res.error) {
      setNotice({ tone: 'warn', text: res.error });
      return;
    }
    setNotice({ tone: 'ok', text: t('Exercice supprimé.', 'Exercise deleted.') });
    await refreshAll();
  }

  const selectedQExercise = exercises.find((ex) => ex.id === qExerciseId) ?? null;
  const isOpenEndedModule =
    selectedQExercise?.moduleCode === 'EO' || selectedQExercise?.moduleCode === 'EE';

  async function handleSubmitQuestion(e: FormEvent) {
    e.preventDefault();
    setNotice(null);
    if (!isAdmin || !qExerciseId) return;

    setBusy(true);
    if (editingQuestionId) {
      const res = await updateExerciseQuestion(editingQuestionId, {
        prompt: qPrompt,
        instructions: qInstructions || null,
        sortOrder: Math.max(1, Number(qSortOrder) || 1),
        points: qPoints.trim() ? Number(qPoints) : 1,
      });
      setBusy(false);
      if (res.error) {
        setNotice({ tone: 'warn', text: res.error });
        return;
      }
      setNotice({ tone: 'ok', text: t('Question mise à jour.', 'Question updated.') });
      resetQuestionForm();
      await refreshAll();
      return;
    }

    const res = await createExerciseQuestion({
      exerciseId: qExerciseId,
      sortOrder: Math.max(1, Number(qSortOrder) || 1),
      prompt: qPrompt,
      questionType: isOpenEndedModule ? 'open_ended' : 'multiple_choice',
      instructions: qInstructions || null,
      points: qPoints.trim() ? Number(qPoints) : 1,
      options: isOpenEndedModule
        ? undefined
        : [
            { label: 'A', text: qOptA },
            { label: 'B', text: qOptB },
            { label: 'C', text: qOptC },
            { label: 'D', text: qOptD },
          ],
      correctOptionKey: isOpenEndedModule ? undefined : qCorrect,
      audioUrl: qAudioUrl || null,
      imageUrl: qImageUrl || null,
      documentUrl: qDocumentUrl || null,
    });
    setBusy(false);

    if (res.error) {
      setNotice({ tone: 'warn', text: res.error });
      return;
    }
    setNotice({
      tone: 'ok',
      text: isOpenEndedModule
        ? t('Question ouverte ajoutée à l’exercice.', 'Open-ended question added.')
        : t('Question QCM ajoutée à l’exercice.', 'Multiple-choice question added.'),
    });
    resetQuestionForm();
    setQSortOrder(String((Number(qSortOrder) || 1) + 1));
    await refreshAll();
  }

  async function handleMoveQuestion(q: ExerciseQuestion, direction: -1 | 1) {
    if (!selectedQExercise) return;
    const sorted = [...selectedQExercise.questions].sort((a, b) => a.sortOrder - b.sortOrder);
    const idx = sorted.findIndex((item) => item.id === q.id);
    const swapIdx = idx + direction;
    if (idx < 0 || swapIdx < 0 || swapIdx >= sorted.length) return;
    const target = sorted[swapIdx];

    setBusy(true);
    const [r1, r2] = await Promise.all([
      updateExerciseQuestion(q.id, { sortOrder: target.sortOrder }),
      updateExerciseQuestion(target.id, { sortOrder: q.sortOrder }),
    ]);
    setBusy(false);
    if (r1.error || r2.error) {
      setNotice({ tone: 'warn', text: r1.error || r2.error || '' });
      return;
    }
    await refreshAll();
  }

  async function handleDeleteQuestion(questionId: string) {
    setBusy(true);
    const res = await deleteExerciseQuestion(questionId);
    setBusy(false);
    setConfirmDeleteId(null);
    if (res.error) {
      setNotice({ tone: 'warn', text: res.error });
      return;
    }
    setNotice({ tone: 'ok', text: t('Question supprimée.', 'Question deleted.') });
    if (editingQuestionId === questionId) resetQuestionForm();
    await refreshAll();
  }

  function formatStatus(value: ContentStatus): string {
    if (value === 'published') return t('Publié', 'Published');
    if (value === 'unpublished') return t('Dépublié', 'Unpublished');
    if (value === 'archived') return t('Archivé', 'Archived');
    return t('Brouillon', 'Draft');
  }

  function tabLabel(item: ManagerTab): string {
    if (item === 'categories') return t('Catégories', 'Categories');
    if (item === 'series') return t('Séries', 'Series');
    if (item === 'questions') return t('Questions', 'Questions');
    return t('Exercices', 'Exercises');
  }

  const normalizedSearch = search.trim().toLowerCase();
  const filteredSeries = series.filter((s) => {
    if (moduleFilter !== 'ALL' && s.moduleCode !== moduleFilter) return false;
    if (statusFilter !== 'ALL' && s.status !== statusFilter) return false;
    if (normalizedSearch && !s.title.toLowerCase().includes(normalizedSearch)) return false;
    return true;
  });

  const filteredExercises = exercises.filter((ex) => {
    if (moduleFilter !== 'ALL' && ex.moduleCode !== moduleFilter) return false;
    if (statusFilter !== 'ALL' && ex.status !== statusFilter) return false;
    if (normalizedSearch && !ex.title.toLowerCase().includes(normalizedSearch)) return false;
    return true;
  });

  const previewExercise = previewExerciseId
    ? exercises.find((ex) => ex.id === previewExerciseId) ?? null
    : null;

  return (
    <AppShell
      variant="admin"
      breadcrumb={t('Console d’administration / Contenus', 'Administration Console / Curriculum')}
      sectionTitle={t('Séries, exercices et questions', 'Series, Exercises & Questions')}
      action={
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#F1F5F9] p-1">
          {(['categories', 'series', 'exercises', 'questions'] as const).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => {
                setTab(item);
                setNotice(null);
                setConfirmDeleteId(null);
                setPreviewExerciseId(null);
              }}
              className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                tab === item ? 'bg-white text-[#0B162C] shadow-xs' : 'text-[#475569]'
              }`}
            >
              {tabLabel(item)}
            </button>
          ))}
        </div>
      }
    >
      {loadError ? (
        <ErrorState
          title={t('Impossible de charger les contenus', 'Unable to load content')}
          message={loadError}
          onRetry={refreshAll}
          retrying={loading}
        />
      ) : null}

      {notice ? (
        <div
          role="status"
          className={`flex items-start gap-2 rounded-lg border px-4 py-3 text-xs ${
            notice.tone === 'ok'
              ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#166534]'
              : 'border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]'
          }`}
        >
          {notice.tone === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          )}
          <span>{notice.text}</span>
        </div>
      ) : null}

      {/* Filters for Series & Exercises */}
      {tab === 'series' || tab === 'exercises' ? (
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#64748B]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('Filtrer par titre...', 'Filter by title...')}
              className="w-full rounded-lg border border-[#CBD3E1] bg-white pl-9 pr-3 py-1.5 text-xs text-[#0B162C]"
            />
          </div>
          <select
            value={moduleFilter}
            onChange={(e) => setModuleFilter(e.target.value as typeof moduleFilter)}
            className="rounded-lg border border-[#CBD3E1] bg-white px-3 py-1.5 text-xs text-[#0B162C]"
          >
            <option value="ALL">{t('Tous les modules', 'All modules')}</option>
            <option value="CO">CO</option>
            <option value="CE">CE</option>
            <option value="EO">EO</option>
            <option value="EE">EE</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
            className="rounded-lg border border-[#CBD3E1] bg-white px-3 py-1.5 text-xs text-[#0B162C]"
          >
            <option value="ALL">{t('Tous les statuts', 'All statuses')}</option>
            <option value="draft">{t('Brouillon', 'Draft')}</option>
            <option value="published">{t('Publié', 'Published')}</option>
            <option value="unpublished">{t('Dépublié', 'Unpublished')}</option>
            <option value="archived">{t('Archivé', 'Archived')}</option>
          </select>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Authoring Form */}
        <section className="lg:col-span-5 rounded-xl border border-[#E2E7F0] bg-white p-6 h-fit">
          {tab === 'categories' ? (
            <div className="space-y-2">
              <h2 className="font-display text-base font-semibold text-[#0B162C]">
                {t('Catégories officielles (lecture seule)', 'Official categories (read-only)')}
              </h2>
              <p className="text-xs text-[#475569] leading-relaxed">
                {t(
                  'Les quatre catégories CO, CE, EO et EE proviennent de la table exercise_categories. Aucune catégorie supplémentaire ne doit être créée.',
                  'The four categories CO, CE, EO, and EE come from exercise_categories.'
                )}
              </p>
            </div>
          ) : tab === 'series' ? (
            <>
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-semibold text-[#0B162C]">
                  {editingSeriesId
                    ? t('Modifier la série', 'Edit series')
                    : t('Créer une série', 'Create series')}
                </h2>
                {editingSeriesId ? (
                  <button
                    type="button"
                    onClick={resetSeriesForm}
                    className="text-xs text-[#64748B] hover:text-[#0B162C] cursor-pointer"
                  >
                    {t('Annuler', 'Cancel')}
                  </button>
                ) : null}
              </div>
              <form onSubmit={handleSubmitSeries} className="mt-4 space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="ser-mod" className="block text-xs font-medium text-[#334155]">
                      {t('Épreuve', 'Module')}
                    </label>
                    <select
                      id="ser-mod"
                      value={seriesModule}
                      onChange={(e) => setSeriesModule(e.target.value as TcfModuleCode)}
                      className="mt-1 w-full rounded-lg border border-[#CBD3E1] bg-white px-3 py-2 text-sm text-[#0B162C]"
                    >
                      <option value="CO">CO</option>
                      <option value="CE">CE</option>
                      <option value="EO">EO</option>
                      <option value="EE">EE</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="ser-cat" className="block text-xs font-medium text-[#334155]">
                      {t('Catégorie', 'Category')}
                    </label>
                    <select
                      id="ser-cat"
                      value={seriesCategoryId}
                      onChange={(e) => setSeriesCategoryId(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#CBD3E1] bg-white px-3 py-2 text-sm text-[#0B162C]"
                    >
                      <option value="">{t('Auto (par module)', 'Auto (by module)')}</option>
                      {categories
                        .filter((c) => c.moduleCode === seriesModule)
                        .map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="ser-title" className="block text-xs font-medium text-[#334155]">
                    {t('Titre de la série', 'Series title')}
                  </label>
                  <input
                    id="ser-title"
                    type="text"
                    required
                    value={seriesTitle}
                    onChange={(e) => setSeriesTitle(e.target.value)}
                    placeholder={t('Ex. Série 01', 'Series title')}
                    className="mt-1 w-full rounded-lg border border-[#CBD3E1] px-3 py-2 text-sm text-[#0B162C]"
                  />
                </div>

                <div>
                  <label htmlFor="ser-desc" className="block text-xs font-medium text-[#334155]">
                    {t('Description', 'Description')}
                  </label>
                  <textarea
                    id="ser-desc"
                    rows={3}
                    value={seriesDescription}
                    onChange={(e) => setSeriesDescription(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#CBD3E1] px-3 py-2 text-sm text-[#0B162C]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="ser-order" className="block text-xs font-medium text-[#334155]">
                      {t('Ordre d’affichage', 'Display order')}
                    </label>
                    <input
                      id="ser-order"
                      type="number"
                      min={1}
                      value={seriesDisplayOrder}
                      onChange={(e) => setSeriesDisplayOrder(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#CBD3E1] px-3 py-2 text-sm text-[#0B162C]"
                    />
                  </div>
                  <div>
                    <label htmlFor="ser-status" className="block text-xs font-medium text-[#334155]">
                      {t('Statut', 'Status')}
                    </label>
                    <select
                      id="ser-status"
                      value={seriesStatus}
                      onChange={(e) => setSeriesStatus(e.target.value as ContentStatus)}
                      className="mt-1 w-full rounded-lg border border-[#CBD3E1] bg-white px-3 py-2 text-sm text-[#0B162C]"
                    >
                      <option value="draft">{t('Brouillon', 'Draft')}</option>
                      <option value="published">{t('Publié', 'Published')}</option>
                      <option value="unpublished">{t('Dépublié', 'Unpublished')}</option>
                      <option value="archived">{t('Archivé', 'Archived')}</option>
                    </select>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full rounded-lg bg-[#1D56EB] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#1746C4] disabled:opacity-50 cursor-pointer"
                >
                  {editingSeriesId
                    ? t('Mettre à jour la série', 'Update Series')
                    : t('Enregistrer la série', 'Save Series')}
                </button>
              </form>
            </>
          ) : tab === 'questions' ? (
            <>
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-semibold text-[#0B162C]">
                  {editingQuestionId
                    ? t('Modifier la question', 'Edit question')
                    : t('Ajouter une question', 'Add question')}
                </h2>
                {editingQuestionId ? (
                  <button
                    type="button"
                    onClick={resetQuestionForm}
                    className="text-xs text-[#64748B] hover:text-[#0B162C] cursor-pointer"
                  >
                    {t('Annuler', 'Cancel')}
                  </button>
                ) : null}
              </div>
              <p className="mt-1 text-xs text-[#64748B]">
                {isOpenEndedModule
                  ? t(
                      'Question ouverte (EO / EE) : aucun QCM n’est imposé.',
                      'Open-ended question (EO / EE): no multiple-choice options imposed.'
                    )
                  : t(
                      'Question QCM (CO / CE) : associez les propositions A–D, la bonne réponse privée et les médias éventuels.',
                      'MCQ question (CO / CE): attach options A–D, private answer key, and optional media.'
                    )}
              </p>

              <form onSubmit={handleSubmitQuestion} className="mt-4 space-y-3.5">
                <div className="grid grid-cols-3 gap-3">
                  <div className="col-span-2">
                    <label htmlFor="q-ex" className="block text-xs font-medium text-[#334155]">
                      {t('Exercice', 'Exercise')}
                    </label>
                    <select
                      id="q-ex"
                      required
                      value={qExerciseId}
                      onChange={(e) => {
                        setQExerciseId(e.target.value);
                        resetQuestionForm();
                        const ex = exercises.find((x) => x.id === e.target.value);
                        setQSortOrder(String((ex?.questions.length ?? 0) + 1));
                      }}
                      className="mt-1 w-full rounded-lg border border-[#CBD3E1] bg-white px-3 py-2 text-sm text-[#0B162C]"
                    >
                      <option value="">{t('Sélectionner...', 'Select...')}</option>
                      {exercises.map((ex) => (
                        <option key={ex.id} value={ex.id}>
                          [{ex.moduleCode}] {ex.title}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="q-order" className="block text-xs font-medium text-[#334155]">
                      {t('Ordre', 'Order')}
                    </label>
                    <input
                      id="q-order"
                      type="number"
                      min={1}
                      value={qSortOrder}
                      onChange={(e) => setQSortOrder(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#CBD3E1] px-3 py-2 text-sm text-[#0B162C]"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="q-prompt" className="block text-xs font-medium text-[#334155]">
                    {t('Énoncé de la question', 'Question prompt')}
                  </label>
                  <textarea
                    id="q-prompt"
                    required
                    rows={2}
                    value={qPrompt}
                    onChange={(e) => setQPrompt(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#CBD3E1] px-3 py-2 text-sm text-[#0B162C]"
                  />
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div className="col-span-2">
                    <label htmlFor="q-inst" className="block text-xs font-medium text-[#334155]">
                      {t('Consignes complémentaires (optionnel)', 'Instructions (optional)')}
                    </label>
                    <input
                      id="q-inst"
                      type="text"
                      value={qInstructions}
                      onChange={(e) => setQInstructions(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#CBD3E1] px-3 py-1.5 text-xs text-[#0B162C]"
                    />
                  </div>
                  <div>
                    <label htmlFor="q-pts" className="block text-xs font-medium text-[#334155]">
                      {t('Points', 'Points')}
                    </label>
                    <input
                      id="q-pts"
                      type="number"
                      min={0}
                      step="0.5"
                      value={qPoints}
                      onChange={(e) => setQPoints(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#CBD3E1] px-3 py-1.5 text-xs text-[#0B162C]"
                    />
                  </div>
                </div>

                {!editingQuestionId && !isOpenEndedModule ? (
                  <>
                    <div className="grid grid-cols-1 gap-2">
                      {(
                        [
                          ['A', qOptA, setQOptA],
                          ['B', qOptB, setQOptB],
                          ['C', qOptC, setQOptC],
                          ['D', qOptD, setQOptD],
                        ] as const
                      ).map(([lbl, val, setter]) => (
                        <input
                          key={lbl}
                          type="text"
                          required
                          value={val}
                          onChange={(e) => setter(e.target.value)}
                          placeholder={t(`Proposition ${lbl}`, `Option ${lbl}`)}
                          className="w-full rounded-lg border border-[#CBD3E1] px-3 py-1.5 text-xs text-[#0B162C]"
                        />
                      ))}
                    </div>

                    <div>
                      <label htmlFor="q-correct" className="block text-xs font-medium text-[#334155]">
                        {t('Bonne réponse (stockée dans question_option_keys)', 'Correct option (question_option_keys)')}
                      </label>
                      <select
                        id="q-correct"
                        value={qCorrect}
                        onChange={(e) => setQCorrect(e.target.value as 'A' | 'B' | 'C' | 'D')}
                        className="mt-1 w-full rounded-lg border border-[#CBD3E1] bg-white px-3 py-2 text-sm text-[#0B162C]"
                      >
                        <option value="A">A</option>
                        <option value="B">B</option>
                        <option value="C">C</option>
                        <option value="D">D</option>
                      </select>
                    </div>
                  </>
                ) : null}

                {!editingQuestionId ? (
                  <div className="grid grid-cols-1 gap-2 pt-2 border-t border-[#EEF2F7]">
                    <input
                      type="text"
                      value={qAudioUrl}
                      onChange={(e) => setQAudioUrl(e.target.value)}
                      placeholder={t('Chemin privé audio (exercise-media)', 'Private audio path (exercise-media)')}
                      className="w-full rounded-lg border border-[#CBD3E1] px-3 py-1.5 text-xs text-[#0B162C]"
                    />
                    <input
                      type="text"
                      value={qImageUrl}
                      onChange={(e) => setQImageUrl(e.target.value)}
                      placeholder={t('Chemin privé image (exercise-media)', 'Private image path (exercise-media)')}
                      className="w-full rounded-lg border border-[#CBD3E1] px-3 py-1.5 text-xs text-[#0B162C]"
                    />
                    <input
                      type="text"
                      value={qDocumentUrl}
                      onChange={(e) => setQDocumentUrl(e.target.value)}
                      placeholder={t('Chemin privé PDF (exercise-media)', 'Private PDF path (exercise-media)')}
                      className="w-full rounded-lg border border-[#CBD3E1] px-3 py-1.5 text-xs text-[#0B162C]"
                    />
                  </div>
                ) : null}

                <button
                  type="submit"
                  disabled={busy || !qExerciseId}
                  className="w-full rounded-lg bg-[#1D56EB] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#1746C4] disabled:opacity-50 cursor-pointer"
                >
                  {editingQuestionId
                    ? t('Mettre à jour la question', 'Update Question')
                    : t('Enregistrer la question', 'Save Question')}
                </button>
              </form>
            </>
          ) : (
            <>
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-semibold text-[#0B162C]">
                  {editingExerciseId
                    ? t('Modifier l’exercice', 'Edit exercise')
                    : t('Créer un exercice', 'Create exercise')}
                </h2>
                {editingExerciseId ? (
                  <button
                    type="button"
                    onClick={resetExerciseForm}
                    className="text-xs text-[#64748B] hover:text-[#0B162C] cursor-pointer"
                  >
                    {t('Annuler', 'Cancel')}
                  </button>
                ) : null}
              </div>
              <p className="mt-1 text-xs text-[#64748B]">
                {t(
                  'Colonnes réelles de la table exercises (les réponses modèles et corrigés s’enregistrent dans l’onglet Corrections).',
                  'Uses real exercises table columns (model responses belong in Corrections).'
                )}
              </p>

              <form onSubmit={handleSubmitExercise} className="mt-4 space-y-3.5">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="ex-mod" className="block text-xs font-medium text-[#334155]">
                      {t('Épreuve', 'Module')}
                    </label>
                    <select
                      id="ex-mod"
                      value={moduleCode}
                      onChange={(e) =>
                        handleModuleOrTaskChange(e.target.value as TcfModuleCode, taskNumber)
                      }
                      className="mt-1 w-full rounded-lg border border-[#CBD3E1] bg-white px-3 py-2 text-sm text-[#0B162C]"
                    >
                      <option value="CO">CO — Compréhension orale</option>
                      <option value="CE">CE — Compréhension écrite</option>
                      <option value="EO">EO — Expression orale</option>
                      <option value="EE">EE — Expression écrite</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="ex-task" className="block text-xs font-medium text-[#334155]">
                      {t('Section / Tâche (EO / EE)', 'Section / Task')}
                    </label>
                    <select
                      id="ex-task"
                      value={taskNumber}
                      onChange={(e) =>
                        handleModuleOrTaskChange(
                          moduleCode,
                          e.target.value as 'none' | '1' | '2' | '3'
                        )
                      }
                      className="mt-1 w-full rounded-lg border border-[#CBD3E1] bg-white px-3 py-2 text-sm text-[#0B162C]"
                    >
                      <option value="none">{t('Non applicable', 'Not applicable')}</option>
                      <option value="1">{t('Tâche 1', 'Task 1')}</option>
                      <option value="2">{t('Tâche 2', 'Task 2')}</option>
                      <option value="3">{t('Tâche 3', 'Task 3')}</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="ex-ser" className="block text-xs font-medium text-[#334155]">
                    {t('Série associée', 'Linked series')}
                  </label>
                  <select
                    id="ex-ser"
                    value={exerciseSeriesId}
                    onChange={(e) => setExerciseSeriesId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#CBD3E1] bg-white px-3 py-2 text-sm text-[#0B162C]"
                  >
                    <option value="">{t('Aucune série', 'No series')}</option>
                    {series
                      .filter((s) => s.moduleCode === moduleCode)
                      .map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.title}
                        </option>
                      ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="ex-title" className="block text-xs font-medium text-[#334155]">
                    {t('Titre de l’exercice', 'Exercise title')}
                  </label>
                  <input
                    id="ex-title"
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#CBD3E1] px-3 py-2 text-sm text-[#0B162C]"
                  />
                </div>

                <div>
                  <label htmlFor="ex-inst" className="block text-xs font-medium text-[#334155]">
                    {t('Consignes et énoncé', 'Instructions & prompt')}
                  </label>
                  <textarea
                    id="ex-inst"
                    rows={3}
                    value={instructions}
                    onChange={(e) => setInstructions(e.target.value)}
                    placeholder={
                      moduleCode === 'EE'
                        ? t(
                            'Indiquez la consigne et le nombre de mots attendu (T1 60–120, T2 120–150, T3 120–180)...',
                            'Include instructions and target word count...'
                          )
                        : ''
                    }
                    className="mt-1 w-full rounded-lg border border-[#CBD3E1] px-3 py-2 text-sm text-[#0B162C]"
                  />
                </div>

                <div>
                  <label htmlFor="ex-desc" className="block text-xs font-medium text-[#334155]">
                    {t('Description / méthodologie', 'Description / methodology')}
                  </label>
                  <textarea
                    id="ex-desc"
                    rows={2}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#CBD3E1] px-3 py-2 text-xs text-[#0B162C]"
                  />
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="number"
                    min={1}
                    value={exerciseDisplayOrder}
                    onChange={(e) => setExerciseDisplayOrder(e.target.value)}
                    placeholder={t('Ordre', 'Order')}
                    className="rounded-lg border border-[#CBD3E1] px-3 py-1.5 text-xs text-[#0B162C]"
                  />
                  <input
                    type="number"
                    min={0}
                    value={durationSeconds}
                    onChange={(e) => setDurationSeconds(e.target.value)}
                    placeholder={t('Durée (sec)', 'Duration (sec)')}
                    className="rounded-lg border border-[#CBD3E1] px-3 py-1.5 text-xs text-[#0B162C]"
                  />
                  <input
                    type="number"
                    min={0}
                    value={preparationSeconds}
                    onChange={(e) => setPreparationSeconds(e.target.value)}
                    placeholder={t('Prép. (sec)', 'Prep (sec)')}
                    className="rounded-lg border border-[#CBD3E1] px-3 py-1.5 text-xs text-[#0B162C]"
                  />
                </div>

                {!editingExerciseId ? (
                  <div className="space-y-2 pt-2 border-t border-[#EEF2F7]">
                    <div className="text-[11px] font-medium text-[#64748B]">
                      {t('Médias initiaux (exercise-media)', 'Initial media paths (exercise-media)')}
                    </div>
                    <input
                      type="text"
                      value={audioUrl}
                      onChange={(e) => setAudioUrl(e.target.value)}
                      placeholder={t('Chemin privé Audio', 'Private audio path')}
                      className="w-full rounded-lg border border-[#CBD3E1] px-3 py-1.5 text-xs text-[#0B162C]"
                    />
                    <input
                      type="text"
                      value={documentUrl}
                      onChange={(e) => setDocumentUrl(e.target.value)}
                      placeholder={t('Chemin privé PDF', 'Private PDF path')}
                      className="w-full rounded-lg border border-[#CBD3E1] px-3 py-1.5 text-xs text-[#0B162C]"
                    />
                    <input
                      type="text"
                      value={imageUrl}
                      onChange={(e) => setImageUrl(e.target.value)}
                      placeholder={t('Chemin privé Image', 'Private image path')}
                      className="w-full rounded-lg border border-[#CBD3E1] px-3 py-1.5 text-xs text-[#0B162C]"
                    />
                    <input
                      type="text"
                      value={videoUrl}
                      onChange={(e) => setVideoUrl(e.target.value)}
                      placeholder={t('Chemin privé Vidéo', 'Private video path')}
                      className="w-full rounded-lg border border-[#CBD3E1] px-3 py-1.5 text-xs text-[#0B162C]"
                    />
                  </div>
                ) : null}

                <div>
                  <label htmlFor="ex-status" className="block text-xs font-medium text-[#334155]">
                    {t('Statut de publication', 'Publication status')}
                  </label>
                  <select
                    id="ex-status"
                    value={status}
                    onChange={(e) => setStatus(e.target.value as ContentStatus)}
                    className="mt-1 w-full rounded-lg border border-[#CBD3E1] bg-white px-3 py-2 text-sm text-[#0B162C]"
                  >
                    <option value="draft">{t('Brouillon', 'Draft')}</option>
                    <option value="published">{t('Publié', 'Published')}</option>
                    <option value="unpublished">{t('Dépublié', 'Unpublished')}</option>
                    <option value="archived">{t('Archivé', 'Archived')}</option>
                  </select>
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full rounded-lg bg-[#1D56EB] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#1746C4] disabled:opacity-50 cursor-pointer"
                >
                  {editingExerciseId
                    ? t('Mettre à jour l’exercice', 'Update Exercise')
                    : t('Enregistrer l’exercice', 'Save Exercise Record')}
                </button>
              </form>
            </>
          )}
        </section>

        {/* Right List */}
        <section className="lg:col-span-7 space-y-4">
          {previewExercise ? (
            <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[11px] font-mono text-[#1D4ED8]">
                    {t('Prévisualisation avant publication', 'Pre-publication preview')} · [
                    {previewExercise.moduleCode}]
                  </div>
                  <h3 className="font-display text-base font-semibold text-[#0B162C]">
                    {previewExercise.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewExerciseId(null)}
                  className="text-xs text-[#1D4ED8] hover:underline cursor-pointer"
                >
                  {t('Fermer', 'Close')}
                </button>
              </div>
              <p className="text-xs text-[#1E3A8A] whitespace-pre-wrap">
                {previewExercise.instructions || t('Aucune consigne saisie.', 'No instructions entered.')}
              </p>
              <div className="text-[11px] text-[#334155]">
                {t('Questions liées :', 'Linked questions:')} {previewExercise.questions.length}
                {previewExercise.audioUrl ? ' · Audio' : ''}
                {previewExercise.documentUrl ? ' · PDF' : ''}
                {previewExercise.imageUrl ? ' · Image' : ''}
              </div>
            </div>
          ) : null}

          {loading ? (
            <div className="h-44 animate-pulse rounded-xl bg-[#E8ECF3]" />
          ) : tab === 'questions' ? (
            !selectedQExercise ? (
              <EmptyState
                icon={FolderKanban}
                title={t('Sélectionnez un exercice', 'Select an exercise')}
                description={t(
                  'Choisissez un exercice (CO, CE, EO ou EE) dans le formulaire à gauche pour consulter, réorganiser ou supprimer ses questions.',
                  'Pick any CO, CE, EO, or EE exercise on the left to inspect, reorder, or delete its questions.'
                )}
              />
            ) : selectedQExercise.questions.length === 0 ? (
              <EmptyState
                icon={FolderKanban}
                title={t('Aucune question dans cet exercice', 'No questions in this exercise')}
                description={t(
                  'Ajoutez la première question via le formulaire à gauche.',
                  'Add the first question using the form on the left.'
                )}
              />
            ) : (
              <div className="overflow-x-auto rounded-xl border border-[#E2E7F0] bg-white">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[#E2E7F0] bg-[#F8FAFD] text-xs font-medium text-[#475569]">
                    <tr>
                      <th className="px-4 py-3">{t('Ordre', 'Order')}</th>
                      <th className="px-4 py-3">{t('Question', 'Question')}</th>
                      <th className="px-4 py-3">{t('Type', 'Type')}</th>
                      <th className="px-4 py-3 text-right">{t('Actions', 'Actions')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF2F7]">
                    {[...selectedQExercise.questions]
                      .sort((a, b) => a.sortOrder - b.sortOrder)
                      .map((q, idx, arr) => (
                        <tr key={q.id}>
                          <td className="px-4 py-3 font-mono text-xs text-[#475569]">
                            {q.sortOrder}
                          </td>
                          <td className="px-4 py-3 text-xs text-[#0B162C]">
                            <div className="font-medium">{q.prompt}</div>
                            {q.options.length > 0 ? (
                              <div className="mt-1 text-[11px] text-[#64748B]">
                                {q.options.map((o) => `${o.label}: ${o.text}`).join(' · ')}
                              </div>
                            ) : null}
                          </td>
                          <td className="px-4 py-3 font-mono text-[11px] text-[#64748B]">
                            {q.questionType === 'open_ended' ? t('Ouverte', 'Open') : 'QCM'}
                          </td>
                          <td className="px-4 py-3 text-right">
                            {confirmDeleteId === q.id ? (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => handleDeleteQuestion(q.id)}
                                  className="rounded px-2 py-1 text-[11px] font-medium bg-[#B91C1C] text-white cursor-pointer"
                                >
                                  {t('Supprimer', 'Delete')}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="rounded px-2 py-1 text-[11px] text-[#475569] border border-[#CBD3E1] cursor-pointer"
                                >
                                  {t('Annuler', 'Cancel')}
                                </button>
                              </div>
                            ) : (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={busy || idx === 0}
                                  onClick={() => handleMoveQuestion(q, -1)}
                                  aria-label={t('Monter', 'Move up')}
                                  className="text-[#475569] hover:text-[#1D56EB] disabled:opacity-30 cursor-pointer"
                                >
                                  <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  disabled={busy || idx === arr.length - 1}
                                  onClick={() => handleMoveQuestion(q, 1)}
                                  aria-label={t('Descendre', 'Move down')}
                                  className="text-[#475569] hover:text-[#1D56EB] disabled:opacity-30 cursor-pointer"
                                >
                                  <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  aria-label={t('Modifier', 'Edit')}
                                  onClick={() => {
                                    setEditingQuestionId(q.id);
                                    setQPrompt(q.prompt);
                                    setQInstructions(q.instructions ?? '');
                                    setQSortOrder(String(q.sortOrder));
                                    setQPoints(String(q.points ?? 1));
                                  }}
                                  className="text-[#475569] hover:text-[#1D56EB] cursor-pointer"
                                >
                                  <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  aria-label={t('Supprimer', 'Delete')}
                                  onClick={() => setConfirmDeleteId(q.id)}
                                  className="text-[#475569] hover:text-[#B91C1C] cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )
          ) : tab === 'categories' && categories.length === 0 ? (
            <EmptyState
              icon={FolderKanban}
              title={t('Aucune catégorie chargée', 'No examination categories loaded')}
              description={t(
                'Les catégories CO, CE, EO et EE s’affichent depuis exercise_categories.',
                'Categories CO, CE, EO, and EE load from exercise_categories.'
              )}
            />
          ) : tab === 'series' && filteredSeries.length === 0 ? (
            <EmptyState
              icon={FolderKanban}
              title={t('Aucune série trouvée', 'No exercise series found')}
              description={t(
                'Les séries créées par les administrateurs apparaîtront ici.',
                'Administrator-created exercise series will appear here.'
              )}
            />
          ) : tab === 'exercises' && filteredExercises.length === 0 ? (
            <EmptyState
              icon={FolderKanban}
              title={t('Aucun exercice trouvé', 'No exercises found')}
              description={t(
                'Aucun exercice n’est intégré par défaut dans cette application.',
                'No educational exercises are hardcoded in this application.'
              )}
            />
          ) : (
            <div className="overflow-x-auto rounded-xl border border-[#E2E7F0] bg-white">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#E2E7F0] bg-[#F8FAFD] text-xs font-medium text-[#475569]">
                  <tr>
                    <th className="px-4 py-3">{t('Épreuve', 'Module')}</th>
                    <th className="px-4 py-3">{t('Ordre', 'Order')}</th>
                    <th className="px-4 py-3">{t('Titre', 'Title')}</th>
                    <th className="px-4 py-3">{t('Statut', 'Status')}</th>
                    {tab === 'series' || tab === 'exercises' ? (
                      <th className="px-4 py-3 text-right">{t('Actions', 'Actions')}</th>
                    ) : null}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF2F7]">
                  {(tab === 'series'
                    ? filteredSeries
                    : tab === 'categories'
                      ? categories
                      : filteredExercises
                  ).map((row) => (
                    <tr key={row.id}>
                      <td className="px-4 py-3 font-mono text-xs text-[#475569]">
                        {row.moduleCode}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-[#64748B]">
                        {'displayOrder' in row
                          ? row.displayOrder ?? 1
                          : 'sortOrder' in row
                            ? row.sortOrder
                            : 1}
                      </td>
                      <td className="px-4 py-3 font-medium text-[#0B162C]">
                        {'title' in row ? row.title : row.name}
                      </td>
                      <td className="px-4 py-3">
                        {'status' in row ? (
                          <StatusText
                            tone={
                              row.status === 'published'
                                ? 'success'
                                : row.status === 'archived'
                                  ? 'neutral'
                                  : 'warning'
                            }
                            label={formatStatus(row.status)}
                          />
                        ) : (
                          <span className="text-xs text-[#64748B]">{t('Actif', 'Active')}</span>
                        )}
                      </td>
                      {tab === 'series' || tab === 'exercises' ? (
                        <td className="px-4 py-3 text-right">
                          {confirmDeleteId === row.id ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  tab === 'series'
                                    ? handleDeleteSeries(row.id)
                                    : handleDeleteExercise(row.id)
                                }
                                className="rounded px-2 py-1 text-[11px] font-medium bg-[#B91C1C] text-white cursor-pointer"
                              >
                                {t('Supprimer', 'Delete')}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="rounded px-2 py-1 text-[11px] text-[#475569] border border-[#CBD3E1] cursor-pointer"
                              >
                                {t('Annuler', 'Cancel')}
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-2">
                              {tab === 'exercises' ? (
                                <button
                                  type="button"
                                  aria-label={t('Prévisualiser', 'Preview')}
                                  title={t('Prévisualiser', 'Preview')}
                                  onClick={() => setPreviewExerciseId(row.id)}
                                  className="text-[#475569] hover:text-[#1D56EB] cursor-pointer"
                                >
                                  <Eye className="w-4 h-4" aria-hidden="true" />
                                </button>
                              ) : null}
                              <button
                                type="button"
                                disabled={busy}
                                aria-label={
                                  'status' in row && row.status === 'published'
                                    ? t('Dépublier', 'Unpublish')
                                    : t('Publier', 'Publish')
                                }
                                title={
                                  'status' in row && row.status === 'published'
                                    ? t('Dépublier', 'Unpublish')
                                    : t('Publier', 'Publish')
                                }
                                onClick={() =>
                                  tab === 'series'
                                    ? handleToggleSeriesPublish(row as ExerciseSeries)
                                    : handleToggleExercisePublish(row as Exercise)
                                }
                                className="text-[#475569] hover:text-[#16A34A] cursor-pointer"
                              >
                                {'status' in row && row.status === 'published' ? (
                                  <EyeOff className="w-4 h-4" aria-hidden="true" />
                                ) : (
                                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                                )}
                              </button>
                              <button
                                type="button"
                                aria-label={t('Modifier', 'Edit')}
                                onClick={() => {
                                  if (tab === 'series') {
                                    const s = row as ExerciseSeries;
                                    setEditingSeriesId(s.id);
                                    setSeriesModule(s.moduleCode);
                                    setSeriesCategoryId(s.categoryId ?? '');
                                    setSeriesTitle(s.title);
                                    setSeriesDescription(s.description ?? '');
                                    setSeriesDisplayOrder(String(s.displayOrder ?? 1));
                                    setSeriesStatus(s.status);
                                  } else {
                                    const ex = row as Exercise;
                                    setEditingExerciseId(ex.id);
                                    setModuleCode(ex.moduleCode);
                                    setExerciseSeriesId(ex.seriesId ?? '');
                                    setTaskNumber(
                                      ex.taskNumber ? (String(ex.taskNumber) as '1' | '2' | '3') : 'none'
                                    );
                                    setTitle(ex.title);
                                    setInstructions(ex.instructions);
                                    setDescription(ex.methodology ?? '');
                                    setExerciseDisplayOrder(String(ex.displayOrder ?? 1));
                                    setDurationSeconds(
                                      ex.durationSeconds !== null ? String(ex.durationSeconds) : ''
                                    );
                                    setPreparationSeconds(
                                      ex.preparationSeconds !== null
                                        ? String(ex.preparationSeconds)
                                        : ''
                                    );
                                    setStatus(ex.status);
                                  }
                                }}
                                className="text-[#475569] hover:text-[#1D56EB] cursor-pointer"
                              >
                                <Pencil className="w-4 h-4" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                aria-label={t('Supprimer', 'Delete')}
                                onClick={() => setConfirmDeleteId(row.id)}
                                className="text-[#475569] hover:text-[#B91C1C] cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" aria-hidden="true" />
                              </button>
                            </div>
                          )}
                        </td>
                      ) : null}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
