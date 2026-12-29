import { useEffect, useState, type FormEvent } from 'react';
import { FolderKanban, AlertCircle, CheckCircle2, Trash2, Pencil } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { EmptyState } from '../../components/shared/EmptyState';
import { StatusText } from '../../components/shared/StatusText';
import { EE_TASK_WORD_RANGES, EO_TASK_TIMING_DEFAULTS } from '../../config/constants';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import {
  createExercise,
  createExerciseQuestion,
  createExerciseSeries,
  deleteExercise,
  deleteExerciseSeries,
  listExamCategories,
  listExercises,
  listExerciseSeries,
  updateExercise,
  updateExerciseSeries,
} from '../../services/supabase/database';
import type {
  ContentStatus,
  ExamCategory,
  Exercise,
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

  const [notice, setNotice] = useState<{ tone: 'ok' | 'warn'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Series form state
  const [editingSeriesId, setEditingSeriesId] = useState<string | null>(null);
  const [seriesModule, setSeriesModule] = useState<TcfModuleCode>('CO');
  const [seriesCategoryId, setSeriesCategoryId] = useState('');
  const [seriesTitle, setSeriesTitle] = useState('');
  const [seriesDescription, setSeriesDescription] = useState('');
  const [seriesStatus, setSeriesStatus] = useState<ContentStatus>('draft');

  // Exercise form state
  const [editingExerciseId, setEditingExerciseId] = useState<string | null>(null);
  const [moduleCode, setModuleCode] = useState<TcfModuleCode>('CO');
  const [exerciseSeriesId, setExerciseSeriesId] = useState('');
  const [title, setTitle] = useState('');
  const [instructions, setInstructions] = useState('');
  const [methodology, setMethodology] = useState('');
  const [modelResponse, setModelResponse] = useState('');
  const [taskNumber, setTaskNumber] = useState<'none' | '1' | '2' | '3'>('none');
  const [durationSeconds, setDurationSeconds] = useState('');
  const [preparationSeconds, setPreparationSeconds] = useState('');
  const [minWords, setMinWords] = useState('');
  const [maxWords, setMaxWords] = useState('');
  const [audioUrl, setAudioUrl] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [documentUrl, setDocumentUrl] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [status, setStatus] = useState<ContentStatus>('draft');

  // Question form state (CO / CE)
  const [qExerciseId, setQExerciseId] = useState('');
  const [qSortOrder, setQSortOrder] = useState('1');
  const [qPrompt, setQPrompt] = useState('');
  const [qOptA, setQOptA] = useState('');
  const [qOptB, setQOptB] = useState('');
  const [qOptC, setQOptC] = useState('');
  const [qOptD, setQOptD] = useState('');
  const [qCorrect, setQCorrect] = useState<'A' | 'B' | 'C' | 'D'>('A');
  const [qAudioUrl, setQAudioUrl] = useState('');
  const [qImageUrl, setQImageUrl] = useState('');
  const [qDocumentUrl, setQDocumentUrl] = useState('');

  async function refreshAll() {
    if (!isConfigured || !isAdmin) return;
    const [cRes, sRes, eRes] = await Promise.all([
      listExamCategories(),
      listExerciseSeries(),
      listExercises(undefined, false),
    ]);
    if (cRes.data) setCategories(cRes.data);
    if (sRes.data) setSeries(sRes.data);
    if (eRes.data) setExercises(eRes.data);
    const loadError = cRes.error || sRes.error || eRes.error;
    if (loadError) {
      setNotice({ tone: 'warn', text: loadError });
    }
  }

  useEffect(() => {
    refreshAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isConfigured, isAdmin]);

  function handleModuleOrTaskChange(nextMod: TcfModuleCode, nextTask: 'none' | '1' | '2' | '3') {
    setModuleCode(nextMod);
    setTaskNumber(nextTask);
    if (nextTask !== 'none') {
      const taskNum = Number(nextTask) as 1 | 2 | 3;
      if (nextMod === 'EE') {
        setMinWords(String(EE_TASK_WORD_RANGES[taskNum].min));
        setMaxWords(String(EE_TASK_WORD_RANGES[taskNum].max));
      }
      if (nextMod === 'EO') {
        setPreparationSeconds(String(EO_TASK_TIMING_DEFAULTS[taskNum].prepSeconds));
        setDurationSeconds(String(EO_TASK_TIMING_DEFAULTS[taskNum].responseSeconds));
      }
    }
  }

  function resetSeriesForm() {
    setEditingSeriesId(null);
    setSeriesTitle('');
    setSeriesDescription('');
    setSeriesCategoryId('');
    setSeriesStatus('draft');
  }

  function resetExerciseForm() {
    setEditingExerciseId(null);
    setExerciseSeriesId('');
    setTitle('');
    setInstructions('');
    setMethodology('');
    setModelResponse('');
    setTaskNumber('none');
    setDurationSeconds('');
    setPreparationSeconds('');
    setMinWords('');
    setMaxWords('');
    setAudioUrl('');
    setImageUrl('');
    setDocumentUrl('');
    setVideoUrl('');
    setStatus('draft');
  }

  async function handleSubmitSeries(e: FormEvent) {
    e.preventDefault();
    setNotice(null);
    if (!isAdmin) {
      setNotice({
        tone: 'warn',
        text: t('Droits administrateur requis.', 'Administrator permissions required.'),
      });
      return;
    }
    setBusy(true);
    const res = editingSeriesId
      ? await updateExerciseSeries(editingSeriesId, {
          moduleCode: seriesModule,
          categoryId: seriesCategoryId || null,
          title: seriesTitle,
          description: seriesDescription || null,
          status: seriesStatus,
        })
      : await createExerciseSeries({
          moduleCode: seriesModule,
          categoryId: seriesCategoryId || null,
          title: seriesTitle,
          description: seriesDescription || null,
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
    if (!isAdmin) {
      setNotice({
        tone: 'warn',
        text: t('Droits administrateur requis.', 'Administrator permissions required.'),
      });
      return;
    }

    const payload = {
      seriesId: exerciseSeriesId || null,
      moduleCode,
      taskNumber: taskNumber === 'none' ? null : (Number(taskNumber) as 1 | 2 | 3),
      title,
      instructions,
      methodology: methodology || null,
      modelResponse: modelResponse || null,
      status,
      durationSeconds: durationSeconds.trim() ? Number(durationSeconds) : null,
      preparationSeconds: preparationSeconds.trim() ? Number(preparationSeconds) : null,
      minWords: minWords.trim() ? Number(minWords) : null,
      maxWords: maxWords.trim() ? Number(maxWords) : null,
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

  async function handleSubmitQuestion(e: FormEvent) {
    e.preventDefault();
    setNotice(null);
    if (!isAdmin) {
      setNotice({
        tone: 'warn',
        text: t('Droits administrateur requis.', 'Administrator permissions required.'),
      });
      return;
    }
    setBusy(true);
    const res = await createExerciseQuestion({
      exerciseId: qExerciseId,
      sortOrder: Number(qSortOrder) || 1,
      prompt: qPrompt,
      options: [
        { label: 'A', text: qOptA },
        { label: 'B', text: qOptB },
        { label: 'C', text: qOptC },
        { label: 'D', text: qOptD },
      ],
      correctOptionKey: qCorrect,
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
      text: t('Question QCM ajoutée à l’exercice.', 'Multiple-choice question added.'),
    });
    setQPrompt('');
    setQOptA('');
    setQOptB('');
    setQOptC('');
    setQOptD('');
    setQAudioUrl('');
    setQImageUrl('');
    setQDocumentUrl('');
    setQSortOrder(String((Number(qSortOrder) || 1) + 1));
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
    if (item === 'questions') return t('Questions QCM', 'MCQ Questions');
    return t('Exercices', 'Exercises');
  }

  const coCeExercises = exercises.filter(
    (ex) => ex.moduleCode === 'CO' || ex.moduleCode === 'CE'
  );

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
      {notice ? (
        <div
          role="status"
          className={`mb-5 flex items-start gap-2 rounded-lg border px-4 py-3 text-xs ${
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

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Authoring Form */}
        <section className="lg:col-span-5 rounded-xl border border-[#E2E7F0] bg-white p-6">
          {tab === 'series' ? (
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
                      <option value="">{t('Aucune', 'None')}</option>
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
                    placeholder={t('Ex. Série officielle 01', 'Series title')}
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
              <h2 className="font-display text-base font-semibold text-[#0B162C]">
                {t('Ajouter une question QCM (CO / CE)', 'Add MCQ Question (CO / CE)')}
              </h2>
              <p className="mt-1 text-xs text-[#64748B]">
                {t(
                  'Associez les propositions A–D, la bonne réponse et les médias propres à cette question.',
                  'Attach options A–D, the correct answer key, and question-specific media.'
                )}
              </p>

              <form onSubmit={handleSubmitQuestion} className="mt-4 space-y-3.5">
                <div className="grid grid-cols-3 gap-3">
                  <div className="col-span-2">
                    <label htmlFor="q-ex" className="block text-xs font-medium text-[#334155]">
                      {t('Exercice CO / CE', 'CO / CE Exercise')}
                    </label>
                    <select
                      id="q-ex"
                      required
                      value={qExerciseId}
                      onChange={(e) => setQExerciseId(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#CBD3E1] bg-white px-3 py-2 text-sm text-[#0B162C]"
                    >
                      <option value="">{t('Sélectionner...', 'Select...')}</option>
                      {coCeExercises.map((ex) => (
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
                    {t('Bonne réponse', 'Correct option')}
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

                <div className="grid grid-cols-1 gap-2 pt-2 border-t border-[#EEF2F7]">
                  <input
                    type="text"
                    value={qAudioUrl}
                    onChange={(e) => setQAudioUrl(e.target.value)}
                    placeholder={t('Chemin/URL audio de la question (CO)', 'Question audio URL/path (CO)')}
                    className="w-full rounded-lg border border-[#CBD3E1] px-3 py-1.5 text-xs text-[#0B162C]"
                  />
                  <input
                    type="text"
                    value={qImageUrl}
                    onChange={(e) => setQImageUrl(e.target.value)}
                    placeholder={t('Chemin/URL image de la question', 'Question image URL/path')}
                    className="w-full rounded-lg border border-[#CBD3E1] px-3 py-1.5 text-xs text-[#0B162C]"
                  />
                  <input
                    type="text"
                    value={qDocumentUrl}
                    onChange={(e) => setQDocumentUrl(e.target.value)}
                    placeholder={t('Chemin/URL PDF associé (CE)', 'Question PDF URL/path (CE)')}
                    className="w-full rounded-lg border border-[#CBD3E1] px-3 py-1.5 text-xs text-[#0B162C]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full rounded-lg bg-[#1D56EB] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#1746C4] disabled:opacity-50 cursor-pointer"
                >
                  {t('Enregistrer la question', 'Save Question')}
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
                  'Enregistré dans la table exercises avec liens vers le bucket privé exercise-media.',
                  'Saved to the exercises table with links to the private exercise-media bucket.'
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
                      <option value="CO">{t('CO — Compréhension orale', 'CO — Listening')}</option>
                      <option value="CE">{t('CE — Compréhension écrite', 'CE — Reading')}</option>
                      <option value="EO">{t('EO — Expression orale', 'EO — Speaking')}</option>
                      <option value="EE">{t('EE — Expression écrite', 'EE — Writing')}</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="ex-task" className="block text-xs font-medium text-[#334155]">
                      {t('Tâche (EO / EE)', 'Task (EO / EE)')}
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
                    className="mt-1 w-full rounded-lg border border-[#CBD3E1] px-3 py-2 text-sm text-[#0B162C]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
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
                    placeholder={t('Préparation (sec)', 'Prep (sec)')}
                    className="rounded-lg border border-[#CBD3E1] px-3 py-1.5 text-xs text-[#0B162C]"
                  />
                  <input
                    type="number"
                    min={0}
                    value={minWords}
                    onChange={(e) => setMinWords(e.target.value)}
                    placeholder={t('Mots min (EE)', 'Min words (EE)')}
                    className="rounded-lg border border-[#CBD3E1] px-3 py-1.5 text-xs text-[#0B162C]"
                  />
                  <input
                    type="number"
                    min={0}
                    value={maxWords}
                    onChange={(e) => setMaxWords(e.target.value)}
                    placeholder={t('Mots max (EE)', 'Max words (EE)')}
                    className="rounded-lg border border-[#CBD3E1] px-3 py-1.5 text-xs text-[#0B162C]"
                  />
                </div>

                <div className="space-y-2 pt-2 border-t border-[#EEF2F7]">
                  <div className="text-[11px] font-medium text-[#64748B]">
                    {t('Médias associés (exercise-media)', 'Attached media (exercise-media)')}
                  </div>
                  <input
                    type="text"
                    value={audioUrl}
                    onChange={(e) => setAudioUrl(e.target.value)}
                    placeholder={t('Chemin / URL Audio', 'Audio path / URL')}
                    className="w-full rounded-lg border border-[#CBD3E1] px-3 py-1.5 text-xs text-[#0B162C]"
                  />
                  <input
                    type="text"
                    value={documentUrl}
                    onChange={(e) => setDocumentUrl(e.target.value)}
                    placeholder={t('Chemin / URL Document PDF', 'PDF document path / URL')}
                    className="w-full rounded-lg border border-[#CBD3E1] px-3 py-1.5 text-xs text-[#0B162C]"
                  />
                  <input
                    type="text"
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    placeholder={t('Chemin / URL Image', 'Image path / URL')}
                    className="w-full rounded-lg border border-[#CBD3E1] px-3 py-1.5 text-xs text-[#0B162C]"
                  />
                  <input
                    type="text"
                    value={videoUrl}
                    onChange={(e) => setVideoUrl(e.target.value)}
                    placeholder={t('Chemin / URL Vidéo', 'Video path / URL')}
                    className="w-full rounded-lg border border-[#CBD3E1] px-3 py-1.5 text-xs text-[#0B162C]"
                  />
                </div>

                {moduleCode === 'EE' ? (
                  <div>
                    <label htmlFor="ex-meth" className="block text-xs font-medium text-[#334155]">
                      {t('Méthodologie (EE)', 'Methodology (EE)')}
                    </label>
                    <textarea
                      id="ex-meth"
                      rows={2}
                      value={methodology}
                      onChange={(e) => setMethodology(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#CBD3E1] px-3 py-2 text-xs text-[#0B162C]"
                    />
                  </div>
                ) : null}

                {moduleCode === 'EO' ? (
                  <div>
                    <label htmlFor="ex-model" className="block text-xs font-medium text-[#334155]">
                      {t('Réponse modèle (EO, verrouillée)', 'Model response (EO, locked)')}
                    </label>
                    <textarea
                      id="ex-model"
                      rows={2}
                      value={modelResponse}
                      onChange={(e) => setModelResponse(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#CBD3E1] px-3 py-2 text-xs text-[#0B162C]"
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
        <section className="lg:col-span-7">
          {tab === 'categories' && categories.length === 0 ? (
            <EmptyState
              icon={FolderKanban}
              title={t('Aucune catégorie chargée', 'No examination categories loaded')}
              description={t(
                'Les catégories organisent les séries pour CO, CE, EO et EE une fois la connexion établie.',
                'Categories organize series across CO, CE, EO, and EE once connected.'
              )}
            />
          ) : tab === 'series' && series.length === 0 ? (
            <EmptyState
              icon={FolderKanban}
              title={t('Aucune série chargée', 'No exercise series loaded')}
              description={t(
                'Les séries créées par les administrateurs apparaîtront ici.',
                'Administrator-created exercise series stored in the database will appear here.'
              )}
            />
          ) : tab === 'questions' && coCeExercises.length === 0 ? (
            <EmptyState
              icon={FolderKanban}
              title={t('Aucun exercice CO ou CE disponible', 'No CO or CE exercise available')}
              description={t(
                'Créez d’abord un exercice CO ou CE pour y associer des questions QCM, des audios et des images.',
                'Create a CO or CE exercise first to attach MCQ questions, audio, and images.'
              )}
            />
          ) : (tab === 'exercises' || tab === 'questions') && exercises.length === 0 ? (
            <EmptyState
              icon={FolderKanban}
              title={t('Aucun exercice importé', 'No exercises imported yet')}
              description={t(
                'Aucun exercice n’est intégré par défaut dans cette application. Importez vos contenus depuis ce panneau après connexion.',
                'No educational exercises are hardcoded in this application. Import exercises through this panel after connecting.'
              )}
            />
          ) : (
            <div className="overflow-x-auto rounded-xl border border-[#E2E7F0] bg-white">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#E2E7F0] bg-[#F8FAFD] text-xs font-medium text-[#475569]">
                  <tr>
                    <th className="px-4 py-3">{t('Épreuve', 'Module')}</th>
                    <th className="px-4 py-3">{t('Titre', 'Title')}</th>
                    <th className="px-4 py-3">{t('Statut', 'Status')}</th>
                    {tab === 'series' || tab === 'exercises' ? (
                      <th className="px-4 py-3 text-right">{t('Actions', 'Actions')}</th>
                    ) : null}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF2F7]">
                  {(tab === 'series'
                    ? series
                    : tab === 'categories'
                      ? categories
                      : tab === 'questions'
                        ? coCeExercises
                        : exercises
                  ).map((row) => (
                    <tr key={row.id}>
                      <td className="px-4 py-3 font-mono text-xs text-[#475569]">
                        {row.moduleCode}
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
                                    setSeriesStatus(s.status);
                                  } else {
                                    const ex = row as Exercise;
                                    setEditingExerciseId(ex.id);
                                    setModuleCode(ex.moduleCode);
                                    setExerciseSeriesId(ex.seriesId ?? '');
                                    setTaskNumber(ex.taskNumber ? (String(ex.taskNumber) as '1' | '2' | '3') : 'none');
                                    setTitle(ex.title);
                                    setInstructions(ex.instructions);
                                    setMethodology(ex.methodology ?? '');
                                    setModelResponse(ex.modelResponse ?? '');
                                    setDurationSeconds(ex.durationSeconds !== null ? String(ex.durationSeconds) : '');
                                    setPreparationSeconds(
                                      ex.preparationSeconds !== null ? String(ex.preparationSeconds) : ''
                                    );
                                    setMinWords(ex.minWords !== null ? String(ex.minWords) : '');
                                    setMaxWords(ex.maxWords !== null ? String(ex.maxWords) : '');
                                    setAudioUrl(ex.audioUrl ?? '');
                                    setImageUrl(ex.imageUrl ?? '');
                                    setDocumentUrl(ex.documentUrl ?? '');
                                    setVideoUrl(ex.videoUrl ?? '');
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
