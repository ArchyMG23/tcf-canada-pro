import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Save,
  AlertCircle,
  CheckCircle2,
  Lock,
  BookOpen,
  FileText,
  ExternalLink,
} from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { ErrorState } from '../../components/shared/ErrorState';
import { ExamTimer } from '../../components/shared/ExamTimer';
import { ModuleLibraryView } from './ModuleLibraryShell';
import {
  EE_TASK_WORD_RANGES,
  FRENCH_SPECIAL_CHARACTERS,
  MODULE_REFERENCE_SPECS,
} from '../../config/constants';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useSignedMediaMap } from '../../hooks/useSignedMediaUrl';
import { listExercises, listExerciseSeries } from '../../services/supabase/database';
import {
  abandonExamSessionRpc,
  canUnlockCorrection,
  saveAnswerRpc,
  startExamSessionRpc,
  submitExamSessionRpc,
} from '../../services/supabase/examSessions';
import type { Exercise, ExerciseSeries } from '../../types';

type LocalSessionStatus = 'idle' | 'in_progress' | 'submitted' | 'evaluated' | 'abandoned';

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function ExpressionEcritePage() {
  const { user, isConfigured } = useAuth();
  const { lang, t } = useLanguage();
  const [view, setView] = useState<'library' | 'training' | 'exam'>('library');
  const [taskFilter, setTaskFilter] = useState<'ALL' | 1 | 2 | 3>('ALL');
  const [promptTab, setPromptTab] = useState<'instructions' | 'methodology' | 'correction'>(
    'instructions'
  );
  const [series, setSeries] = useState<ExerciseSeries[]>([]);
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [libraryLoading, setLibraryLoading] = useState(false);
  const [libraryError, setLibraryError] = useState<string | null>(null);
  const [activeExercise, setActiveExercise] = useState<Exercise | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [sessionStatus, setSessionStatus] = useState<LocalSessionStatus>('idle');
  const [sessionBusy, setSessionBusy] = useState(false);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [activeTask, setActiveTask] = useState<1 | 2 | 3>(1);
  const [responses, setResponses] = useState<Record<1 | 2 | 3, string>>({
    1: '',
    2: '',
    3: '',
  });
  const [savedTasks, setSavedTasks] = useState<Partial<Record<1 | 2 | 3, string>>>({});
  const [saveState, setSaveState] = useState<{
    tone: 'idle' | 'saving' | 'ok' | 'err';
    note: string;
  }>({ tone: 'idle', note: '' });

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const locale = lang === 'fr' ? 'fr-FR' : 'en-CA';

  const loadLibrary = useCallback(async () => {
    if (!isConfigured) return;
    setLibraryLoading(true);
    setLibraryError(null);
    const [sRes, eRes] = await Promise.all([listExerciseSeries('EE', true), listExercises('EE', true)]);
    if (sRes.error) setSeries([]);
    else if (sRes.data) setSeries(sRes.data);
    if (eRes.error) setExercises([]);
    else if (eRes.data) setExercises(eRes.data);
    const err = sRes.error || eRes.error;
    if (err) setLibraryError(err);
    setLibraryLoading(false);
  }, [isConfigured]);

  useEffect(() => {
    if (!isConfigured) return;
    let mounted = true;
    setLibraryLoading(true);
    setLibraryError(null);
    Promise.all([listExerciseSeries('EE', true), listExercises('EE', true)]).then(([sRes, eRes]) => {
      if (!mounted) return;
      if (sRes.error) setSeries([]);
      else if (sRes.data) setSeries(sRes.data);
      if (eRes.error) setExercises([]);
      else if (eRes.data) setExercises(eRes.data);
      const err = sRes.error || eRes.error;
      if (err) setLibraryError(err);
      setLibraryLoading(false);
    });
    return () => {
      mounted = false;
    };
  }, [isConfigured]);

  function getWordRange(taskNum: 1 | 2 | 3): { min: number; max: number } {
    if (
      activeExercise &&
      activeExercise.taskNumber === taskNum &&
      activeExercise.minWords !== null &&
      activeExercise.maxWords !== null
    ) {
      return { min: activeExercise.minWords, max: activeExercise.maxWords };
    }
    return EE_TASK_WORD_RANGES[taskNum];
  }

  function getTaskStatusLabel(taskNum: 1 | 2 | 3): {
    label: string;
    toneClass: string;
  } {
    const words = countWords(responses[taskNum]);
    const range = getWordRange(taskNum);
    if (savedTasks[taskNum]) {
      return { label: t('Sauvegardée', 'Saved'), toneClass: 'text-[#16A34A]' };
    }
    if (words === 0) {
      return { label: t('Non commencée', 'Not started'), toneClass: 'text-[#64748B]' };
    }
    if (words < range.min) {
      return { label: t('Sous le min.', 'Below min.'), toneClass: 'text-[#B45309]' };
    }
    if (words > range.max) {
      return { label: t('Hors plage', 'Over limit'), toneClass: 'text-[#B91C1C]' };
    }
    return { label: t('Dans la plage', 'Within range'), toneClass: 'text-[#1D56EB]' };
  }

  const text = responses[activeTask];
  const wordCount = countWords(text);
  const charCount = text.length;
  const completedTasks = ([1, 2, 3] as const).filter(
    (taskNum) => countWords(responses[taskNum]) > 0
  ).length;
  const savedTaskCount = ([1, 2, 3] as const).filter((n) => Boolean(savedTasks[n])).length;
  const progressPct = Math.round((completedTasks / 3) * 100);
  const activeRange = getWordRange(activeTask);
  const isExamMode = view === 'exam';
  const isLocked = sessionStatus === 'submitted' || sessionStatus === 'evaluated';

  const correctionGate = canUnlockCorrection({
    sessionStatus,
    answeredCount: completedTasks,
    serverAuthorized: false,
  });

  function openWorkspace(ex: Exercise | null, mode: 'training' | 'exam') {
    setActiveExercise(ex);
    if (ex?.taskNumber) setActiveTask(ex.taskNumber);
    setSessionId(null);
    setSessionStatus('idle');
    setConfirmSubmit(false);
    setPromptTab('instructions');
    setSaveState({ tone: 'idle', note: '' });
    setView(mode);
  }

  function clearTaskSavedStamp(taskNum: 1 | 2 | 3) {
    setSavedTasks((prev) => {
      if (!prev[taskNum]) return prev;
      const next = { ...prev };
      delete next[taskNum];
      return next;
    });
  }

  function insertSpecialChar(char: string) {
    if (isLocked) return;
    const el = textareaRef.current;
    if (!el) {
      setResponses((prev) => ({ ...prev, [activeTask]: prev[activeTask] + char }));
      clearTaskSavedStamp(activeTask);
      return;
    }
    const start = el.selectionStart ?? text.length;
    const end = el.selectionEnd ?? text.length;
    const updated = text.slice(0, start) + char + text.slice(end);
    setResponses((prev) => ({ ...prev, [activeTask]: updated }));
    clearTaskSavedStamp(activeTask);
    window.requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + char.length, start + char.length);
    });
  }

  async function handleStartSession() {
    setSaveState({ tone: 'idle', note: '' });
    setConfirmSubmit(false);
    setSessionBusy(true);
    const res = await startExamSessionRpc({
      moduleCode: 'EE',
      seriesId: activeExercise?.seriesId ?? null,
      exerciseId: activeExercise?.id ?? null,
    });
    setSessionBusy(false);
    if (res.error || !res.data) {
      setSaveState({
        tone: 'err',
        note:
          res.error ||
          t('Impossible de démarrer la session écrite.', 'Could not start written session.'),
      });
      return;
    }
    setSessionId(res.data.sessionId);
    setSessionStatus('in_progress');
    setSaveState({
      tone: 'ok',
      note: t(`Session démarrée (${res.data.sessionId}).`, `Session started (${res.data.sessionId}).`),
    });
  }

  async function handleSaveResponse() {
    if (isLocked) return;
    if (!user || !isConfigured) {
      setSaveState({
        tone: 'err',
        note: t(
          'La sauvegarde distante nécessite une session connectée. Votre texte reste conservé en mémoire dans l’éditeur.',
          'Saving responses requires a connected session. Your text remains safely in editor memory.'
        ),
      });
      return;
    }
    if (!sessionId) {
      setSaveState({
        tone: 'err',
        note: t(
          'Démarrez d’abord une session vérifiée afin de rattacher votre réponse à votre dossier.',
          'Start a verified examination session first so responses attach to your session record.'
        ),
      });
      return;
    }
    setSaveState({
      tone: 'saving',
      note: t('Enregistrement de la réponse...', 'Saving response...'),
    });
    const res = await saveAnswerRpc({
      sessionId,
      questionId: null,
      taskNumber: activeTask,
      responseText: text,
    });
    if (res.error) {
      setSaveState({
        tone: 'err',
        note: t(
          `Échec de la sauvegarde (texte conservé en mémoire) : ${res.error}`,
          `Save failed (text retained in memory): ${res.error}`
        ),
      });
    } else {
      const timestamp = new Date().toLocaleTimeString(locale);
      setSavedTasks((prev) => ({ ...prev, [activeTask]: timestamp }));
      setSaveState({
        tone: 'ok',
        note: t(`Enregistré à ${timestamp}`, `Saved at ${timestamp}`),
      });
    }
  }

  async function handleSubmitSession() {
    if (!sessionId) return;
    if (completedTasks === 0) {
      setConfirmSubmit(false);
      setSaveState({
        tone: 'err',
        note: t(
          'Impossible de soumettre une tentative vide. Rédigez au moins une tâche avant la soumission.',
          'Cannot submit an empty attempt. Write at least one task before submitting.'
        ),
      });
      return;
    }
    setSessionBusy(true);
    const res = await submitExamSessionRpc(sessionId);
    setSessionBusy(false);
    setConfirmSubmit(false);
    if (res.error) {
      setSaveState({ tone: 'err', note: res.error });
      return;
    }
    setSessionStatus('submitted');
    setSaveState({
      tone: 'ok',
      note: t(
        'Votre session d’expression écrite a été soumise.',
        'Written examination session submitted.'
      ),
    });
    setSessionId(null);
  }

  async function handleAbandonSession() {
    if (!sessionId) return;
    setSessionBusy(true);
    const res = await abandonExamSessionRpc(sessionId, 'Candidate abandoned EE session');
    setSessionBusy(false);
    setConfirmSubmit(false);
    if (res.error) {
      setSaveState({ tone: 'err', note: res.error });
      return;
    }
    setSessionStatus('abandoned');
    setSaveState({
      tone: 'ok',
      note: t(
        'La session d’expression écrite a été abandonnée.',
        'Written examination session abandoned.'
      ),
    });
    setSessionId(null);
  }

  const referenceResources = activeExercise?.resources ?? [];
  const resourcePaths = [
    ...(activeExercise?.documentUrl ? [activeExercise.documentUrl] : []),
    ...referenceResources.map((r) => r.url),
  ];
  const signedResources = useSignedMediaMap(resourcePaths);

  return (
    <AppShell
      variant="candidate"
      breadcrumb={t('Épreuves TCF / EE', 'TCF Modules / EE')}
      sectionTitle="Expression écrite"
      action={
        <div className="flex items-center gap-1 rounded-lg bg-[#F1F5F9] p-1">
          {(
            [
              { id: 'library', label: t('Bibliothèque', 'Library') },
              { id: 'training', label: t('Entraînement', 'Training') },
              { id: 'exam', label: t('Examen', 'Exam') },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setView(item.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                view === item.id ? 'bg-white text-[#0B162C] shadow-xs' : 'text-[#475569]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      }
    >
      {view === 'library' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-1.5">
            {(['ALL', 1, 2, 3] as const).map((task) => (
              <button
                key={String(task)}
                type="button"
                onClick={() => setTaskFilter(task)}
                className={`rounded-lg px-3.5 py-2 text-xs font-medium border cursor-pointer transition-colors ${
                  taskFilter === task
                    ? 'border-[#0B162C] bg-[#0B162C] text-white'
                    : 'border-[#E2E7F0] bg-white text-[#334155] hover:bg-[#F8FAFD]'
                }`}
              >
                {task === 'ALL'
                  ? t('Toutes les tâches', 'All Tasks')
                  : t(
                      `Tâche ${task} (${EE_TASK_WORD_RANGES[task].min}–${EE_TASK_WORD_RANGES[task].max} mots)`,
                      `Task ${task} (${EE_TASK_WORD_RANGES[task].min}–${EE_TASK_WORD_RANGES[task].max} words)`
                    )}
              </button>
            ))}
          </div>

          {libraryLoading ? (
            <div className="h-44 animate-pulse rounded-xl bg-[#E8ECF3]" />
          ) : libraryError ? (
            <ErrorState
              title={t(
                'Impossible de charger les séries EE',
                'Unable to load EE series'
              )}
              message={libraryError}
              onRetry={loadLibrary}
              retrying={libraryLoading}
            />
          ) : (
            <ModuleLibraryView
              moduleName="Expression écrite"
              series={series}
              exercises={exercises}
              taskFilter={taskFilter}
              referenceSpecLabel={t(
                `Format de référence : 3 tâches · ${MODULE_REFERENCE_SPECS.EE.durationMinutes} min · T1 60–120 / T2 120–150 / T3 120–180 mots`,
                `Reference format: 3 tasks · ${MODULE_REFERENCE_SPECS.EE.durationMinutes} min · T1 60–120 / T2 120–150 / T3 120–180 words`
              )}
              onSelectExercise={(ex, mode) => openWorkspace(ex, mode)}
              onOpenEmptyWorkspace={(mode) => openWorkspace(null, mode)}
            />
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {/* Session Control Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E7F0] bg-white px-4 py-3">
            <div className="flex flex-wrap items-center gap-3 text-xs text-[#475569]">
              <span>
                <span className="font-medium text-[#0B162C]">
                  {isExamMode
                    ? t('Mode examen :', 'Exam mode:')
                    : t('Mode entraînement :', 'Training mode:')}
                </span>{' '}
                <span className="font-mono">{sessionId ?? t('Non démarrée', 'Not started')}</span>
              </span>
              <span className="font-mono text-[11px] text-[#64748B]">
                {t(
                  `Progression : ${completedTasks} / 3 tâches (${savedTaskCount} sauvegardée(s))`,
                  `Progress: ${completedTasks} / 3 tasks (${savedTaskCount} saved)`
                )}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {!sessionId ? (
                <button
                  type="button"
                  disabled={sessionBusy}
                  onClick={handleStartSession}
                  className="rounded-lg bg-[#1D56EB] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#1746C4] disabled:opacity-50 cursor-pointer"
                >
                  {t('Démarrer la session', 'Start Session')}
                </button>
              ) : confirmSubmit ? (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs text-[#334155]">
                    {t(
                      `Confirmer la soumission (${completedTasks}/3 tâches) ?`,
                      `Confirm submission (${completedTasks}/3 tasks)?`
                    )}
                  </span>
                  <button
                    type="button"
                    disabled={sessionBusy}
                    onClick={handleSubmitSession}
                    className="rounded-lg bg-[#1D56EB] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#1746C4] disabled:opacity-50 cursor-pointer"
                  >
                    {t('Confirmer', 'Confirm')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmSubmit(false)}
                    className="rounded-lg border border-[#CBD3E1] px-3 py-1.5 text-xs font-medium text-[#475569] hover:bg-[#F4F6FA] cursor-pointer"
                  >
                    {t('Annuler', 'Cancel')}
                  </button>
                </div>
              ) : (
                <>
                  <button
                    type="button"
                    disabled={sessionBusy}
                    onClick={() => setConfirmSubmit(true)}
                    className="rounded-lg bg-[#1D56EB] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#1746C4] disabled:opacity-50 cursor-pointer"
                  >
                    {t('Soumettre la session', 'Submit Session')}
                  </button>
                  <button
                    type="button"
                    disabled={sessionBusy}
                    onClick={handleAbandonSession}
                    className="rounded-lg border border-[#CBD3E1] px-3.5 py-1.5 text-xs font-medium text-[#475569] hover:bg-[#F4F6FA] disabled:opacity-50 cursor-pointer"
                  >
                    {t('Abandonner', 'Abandon')}
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Progress Bar */}
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E2E7F0]">
            <div
              className="h-full bg-[#1D56EB] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Side Task Navigation Panel (Sticky on Desktop) */}
            <aside className="lg:col-span-3 space-y-3">
              <div className="lg:sticky lg:top-20 rounded-xl border border-[#E2E7F0] bg-white p-4 space-y-4">
                <ExamTimer
                  key={`ee-timer-${activeExercise?.id ?? 'empty'}-${activeExercise?.durationSeconds ?? MODULE_REFERENCE_SPECS.EE.durationSeconds}`}
                  label={t('Temps restant', 'Writing Exam Timer')}
                  initialSeconds={
                    activeExercise?.durationSeconds ?? MODULE_REFERENCE_SPECS.EE.durationSeconds
                  }
                  compact
                />

                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-[#64748B] mb-2">
                    {t('Navigation des tâches', 'Task Navigation')}
                  </div>
                  <div className="grid grid-cols-3 gap-2 lg:grid-cols-1">
                    {([1, 2, 3] as const).map((taskNum) => {
                      const words = countWords(responses[taskNum]);
                      const range = getWordRange(taskNum);
                      const status = getTaskStatusLabel(taskNum);
                      const isActive = activeTask === taskNum;
                      return (
                        <button
                          key={taskNum}
                          type="button"
                          onClick={() => {
                            setActiveTask(taskNum);
                            setSaveState({ tone: 'idle', note: '' });
                          }}
                          className={`text-left rounded-lg border p-2.5 cursor-pointer transition-colors ${
                            isActive
                              ? 'border-[#1D56EB] bg-[#EFF6FF]'
                              : 'border-[#E2E7F0] bg-white hover:border-[#2563EB]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs font-semibold text-[#0B162C]">
                              {t(`Tâche ${taskNum}`, `Task ${taskNum}`)}
                            </span>
                            <span className="font-mono text-[11px] text-[#334155]">
                              {words}
                            </span>
                          </div>
                          <div className="mt-1 text-[10px] font-mono text-[#64748B]">
                            {range.min}–{range.max} {t('mots', 'words')}
                          </div>
                          <div className={`mt-0.5 text-[10px] font-medium ${status.toneClass}`}>
                            {status.label}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </aside>

            {/* Prompt & Writing Workspace */}
            <div className="lg:col-span-9 space-y-5">
              {/* Prompt Card with Tabs */}
              <div className="rounded-xl border border-[#E2E7F0] bg-white p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EEF2F7] pb-3">
                  <div>
                    <div className="text-xs font-mono text-[#64748B]">
                      {t(`Tâche ${activeTask}`, `Task ${activeTask}`)} · {activeRange.min}–
                      {activeRange.max} {t('mots requis', 'words required')}
                    </div>
                    <h2 className="mt-0.5 font-display text-lg font-semibold text-[#0B162C]">
                      {activeExercise
                        ? activeExercise.title
                        : t('Consignes de la tâche importée', 'Imported Task Instructions')}
                    </h2>
                  </div>

                  <div className="flex items-center gap-1 rounded-lg bg-[#F1F5F9] p-1 text-xs">
                    <button
                      type="button"
                      onClick={() => setPromptTab('instructions')}
                      className={`rounded-md px-2.5 py-1 cursor-pointer ${
                        promptTab === 'instructions'
                          ? 'bg-white text-[#0B162C] font-medium shadow-xs'
                          : 'text-[#475569]'
                      }`}
                    >
                      {t('Consignes', 'Instructions')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPromptTab('methodology')}
                      className={`rounded-md px-2.5 py-1 cursor-pointer ${
                        promptTab === 'methodology'
                          ? 'bg-white text-[#0B162C] font-medium shadow-xs'
                          : 'text-[#475569]'
                      }`}
                    >
                      {t('Méthodologie & ressources', 'Methodology & resources')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPromptTab('correction')}
                      className={`rounded-md px-2.5 py-1 cursor-pointer ${
                        promptTab === 'correction'
                          ? 'bg-white text-[#0B162C] font-medium shadow-xs'
                          : 'text-[#475569]'
                      }`}
                    >
                      {t('Correction', 'Correction')}
                    </button>
                  </div>
                </div>

                {promptTab === 'instructions' ? (
                  <p className="text-sm text-[#334155] leading-relaxed whitespace-pre-wrap">
                    {activeExercise?.instructions ||
                      t(
                        'Les consignes et les limites de mots s’affichent directement à partir de l’exercice publié. Aucun sujet fictif n’est inséré dans l’interface.',
                        'Task instructions and official word limits load directly from the imported exercise. No sample prompts are hardcoded.'
                      )}
                  </p>
                ) : promptTab === 'methodology' ? (
                  <div className="space-y-3">
                    {isExamMode ? (
                      <div className="flex items-start gap-2.5 rounded-lg border border-[#E2E7F0] bg-[#F8FAFD] p-3.5 text-xs text-[#334155]">
                        <Lock className="w-4 h-4 text-[#64748B] shrink-0 mt-0.5" aria-hidden="true" />
                        <span>
                          {t(
                            'La méthodologie et les aides rédactionnelles sont masquées en mode examen. Passez en mode entraînement pour les consulter.',
                            'Methodology and writing guides are hidden in exam mode. Switch to training mode to view them.'
                          )}
                        </span>
                      </div>
                    ) : (
                      <>
                        {activeExercise?.methodology ? (
                          <div className="rounded-lg border border-[#E2E7F0] bg-[#F8FAFD] p-4">
                            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B162C] mb-1.5">
                              <BookOpen className="w-3.5 h-3.5 text-[#1D56EB]" aria-hidden="true" />
                              <span>{t('Méthodologie importée', 'Imported methodology')}</span>
                            </div>
                            <p className="text-xs text-[#334155] leading-relaxed whitespace-pre-wrap">
                              {activeExercise.methodology}
                            </p>
                          </div>
                        ) : null}

                        {activeExercise?.documentUrl ? (
                          (() => {
                            const docState = signedResources[activeExercise.documentUrl];
                            if (docState?.loading || !docState) {
                              return (
                                <div className="rounded-lg border border-[#E2E7F0] bg-[#F8FAFD] px-3.5 py-2.5 text-xs text-[#64748B]">
                                  {t(
                                    'Génération du lien sécurisé du document...',
                                    'Generating secure document link...'
                                  )}
                                </div>
                              );
                            }
                            if (docState.error || !docState.url) {
                              return (
                                <div
                                  role="alert"
                                  className="flex items-start gap-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#991B1B]"
                                >
                                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                                  <span>
                                    {docState.error ||
                                      t(
                                        'Document associé inaccessible.',
                                        'Attached document unavailable.'
                                      )}
                                  </span>
                                </div>
                              );
                            }
                            return (
                              <a
                                href={docState.url}
                                target="_blank"
                                rel="noreferrer"
                                className="flex items-center justify-between gap-2 rounded-lg border border-[#E2E7F0] px-3.5 py-2.5 text-xs text-[#0B162C] hover:border-[#1D56EB]"
                              >
                                <span className="inline-flex items-center gap-2 truncate">
                                  <FileText className="w-4 h-4 text-[#1D56EB] shrink-0" aria-hidden="true" />
                                  <span className="truncate">
                                    {t('Document associé à la tâche', 'Document attached to task')}
                                  </span>
                                </span>
                                <ExternalLink className="w-3.5 h-3.5 text-[#64748B] shrink-0" aria-hidden="true" />
                              </a>
                            );
                          })()
                        ) : null}

                        {referenceResources.map((res, idx) => {
                          const resState = signedResources[res.url];
                          if (resState?.loading || !resState) {
                            return (
                              <div
                                key={`${res.url}-${idx}`}
                                className="rounded-lg border border-[#E2E7F0] bg-[#F8FAFD] px-3.5 py-2.5 text-xs text-[#64748B]"
                              >
                                {res.label} — {t('signature en cours...', 'signing...')}
                              </div>
                            );
                          }
                          if (resState.error || !resState.url) {
                            return (
                              <div
                                key={`${res.url}-${idx}`}
                                role="alert"
                                className="flex items-start gap-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#991B1B]"
                              >
                                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                                <span>
                                  {res.label} :{' '}
                                  {resState.error || t('média inaccessible.', 'media unavailable.')}
                                </span>
                              </div>
                            );
                          }
                          return (
                            <a
                              key={`${res.url}-${idx}`}
                              href={resState.url}
                              target="_blank"
                              rel="noreferrer"
                              className="flex items-center justify-between gap-2 rounded-lg border border-[#E2E7F0] px-3.5 py-2.5 text-xs text-[#0B162C] hover:border-[#1D56EB]"
                            >
                              <span className="inline-flex items-center gap-2 truncate">
                                <FileText className="w-4 h-4 text-[#1D56EB] shrink-0" aria-hidden="true" />
                                <span className="truncate">{res.label}</span>
                              </span>
                              <span className="font-mono text-[10px] uppercase text-[#64748B]">
                                {res.type}
                              </span>
                            </a>
                          );
                        })}

                        {!activeExercise?.methodology &&
                        !activeExercise?.documentUrl &&
                        referenceResources.length === 0 ? (
                          <p className="text-xs text-[#64748B]">
                            {t(
                              'Aucune méthodologie ni ressource n’est associée à cet exercice pour le moment.',
                              'No methodology or resource is attached to this exercise yet.'
                            )}
                          </p>
                        ) : null}
                      </>
                    )}
                  </div>
                ) : (
                  <div className="flex items-start gap-2.5 rounded-lg border border-[#E2E7F0] bg-[#F8FAFD] p-3.5 text-xs text-[#334155]">
                    <Lock className="w-4 h-4 text-[#1D56EB] shrink-0 mt-0.5" aria-hidden="true" />
                    <div>
                      <div className="font-medium text-[#0B162C]">
                        {t('Correction verrouillée', 'Correction locked')}
                      </div>
                      <p className="mt-1 text-[#475569]">
                        {t(correctionGate.reasonFr, correctionGate.reasonEn)}
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Writing Editor */}
              <div className="rounded-xl border border-[#E2E7F0] bg-white p-5 space-y-4">
                {isLocked ? (
                  <div className="flex items-center gap-2 rounded-lg border border-[#E2E7F0] bg-[#F8FAFD] px-3 py-2 text-xs text-[#475569]">
                    <Lock className="w-3.5 h-3.5 shrink-0 text-[#64748B]" aria-hidden="true" />
                    <span>
                      {t(
                        'Session soumise : votre texte est verrouillé en lecture seule.',
                        'Session submitted: your text is locked read-only.'
                      )}
                    </span>
                  </div>
                ) : null}

                <div>
                  <div className="text-[11px] font-medium text-[#64748B] mb-2">
                    {t('Caractères spéciaux français', 'French Special Characters')}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {FRENCH_SPECIAL_CHARACTERS.map((char) => (
                      <button
                        key={char}
                        type="button"
                        disabled={isLocked}
                        onClick={() => insertSpecialChar(char)}
                        className="flex h-8 w-8 items-center justify-center rounded-md border border-[#E2E7F0] bg-[#F8FAFD] text-sm font-medium text-[#0B162C] hover:border-[#1D56EB] hover:bg-[#EFF6FF] disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
                      >
                        {char}
                      </button>
                    ))}
                  </div>
                </div>

                <textarea
                  ref={textareaRef}
                  value={text}
                  disabled={isLocked}
                  onChange={(e) => {
                    if (isLocked) return;
                    setResponses((prev) => ({
                      ...prev,
                      [activeTask]: e.target.value,
                    }));
                    clearTaskSavedStamp(activeTask);
                  }}
                  rows={12}
                  placeholder={t(
                    `Rédigez votre réponse pour la tâche ${activeTask} (${activeRange.min}–${activeRange.max} mots)...`,
                    `Write your Task ${activeTask} response (${activeRange.min}–${activeRange.max} words)...`
                  )}
                  className="w-full rounded-lg border border-[#CBD3E1] bg-white px-4 py-3 text-sm text-[#0B162C] leading-relaxed focus:border-[#1D56EB] focus:outline-none disabled:bg-[#F8FAFD] disabled:text-[#475569] disabled:cursor-not-allowed resize-y"
                />

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between pt-2 border-t border-[#EEF2F7]">
                  <div className="flex flex-wrap items-center gap-4 text-xs font-mono tabular-nums text-[#334155]">
                    <span>
                      {t('Mots : ', 'Words: ')}
                      <strong
                        className={
                          wordCount > activeRange.max
                            ? 'text-[#B91C1C]'
                            : wordCount >= activeRange.min
                              ? 'text-[#16A34A]'
                              : 'text-[#0B162C]'
                        }
                      >
                        {wordCount}
                      </strong>
                      <span className="text-[#64748B]">
                        {' '}
                        / {activeRange.min}–{activeRange.max}
                      </span>
                    </span>
                    <span>
                      {t('Caractères : ', 'Characters: ')}
                      <strong className="text-[#0B162C]">{charCount}</strong>
                    </span>
                  </div>

                  <button
                    type="button"
                    disabled={isLocked || saveState.tone === 'saving'}
                    onClick={handleSaveResponse}
                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#1D56EB] px-4 py-2 text-xs font-medium text-white hover:bg-[#1746C4] disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Save className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t('Enregistrer la réponse', 'Save Response')}</span>
                  </button>
                </div>

                {saveState.note ? (
                  <div
                    role="status"
                    className={`flex items-start gap-2 rounded-lg border px-3.5 py-2 text-xs ${
                      saveState.tone === 'ok'
                        ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#166534]'
                        : 'border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]'
                    }`}
                  >
                    {saveState.tone === 'ok' ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    ) : (
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    )}
                    <span>{saveState.note}</span>
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
