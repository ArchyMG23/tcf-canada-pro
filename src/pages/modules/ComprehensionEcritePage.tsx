import { useCallback, useEffect, useState } from 'react';
import {
  BookOpen,
  FileText,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  CheckCircle2,
  Lock,
} from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { ErrorState } from '../../components/shared/ErrorState';
import { ExamTimer } from '../../components/shared/ExamTimer';
import { ModuleLibraryView } from './ModuleLibraryShell';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { MODULE_REFERENCE_SPECS } from '../../config/constants';
import { useSignedMediaUrl } from '../../hooks/useSignedMediaUrl';
import { listExercises, listExerciseSeries } from '../../services/supabase/database';
import {
  abandonExamSessionRpc,
  canUnlockCorrection,
  saveAnswerRpc,
  startExamSessionRpc,
  submitExamSessionRpc,
} from '../../services/supabase/examSessions';
import type { Exercise, ExerciseSeries } from '../../types';

export function ComprehensionEcritePage() {
  const { isConfigured } = useAuth();
  const { t } = useLanguage();
  const [view, setView] = useState<'library' | 'training' | 'exam'>('library');
  const [series, setSeries] = useState<ExerciseSeries[]>([]);
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [libraryLoading, setLibraryLoading] = useState(false);
  const [libraryError, setLibraryError] = useState<string | null>(null);
  const [activeExercise, setActiveExercise] = useState<Exercise | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [sessionStatus, setSessionStatus] = useState<
    'idle' | 'in_progress' | 'submitted' | 'evaluated' | 'abandoned'
  >('idle');
  const [sessionBusy, setSessionBusy] = useState(false);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [sessionNotice, setSessionNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );
  const [questionIndex, setQuestionIndex] = useState(0);
  const [visitedIndices, setVisitedIndices] = useState<number[]>([0]);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, string>>({});
  const [unsavedQueue, setUnsavedQueue] = useState<string[]>([]);

  const loadLibrary = useCallback(async () => {
    if (!isConfigured) return;
    setLibraryLoading(true);
    setLibraryError(null);
    const [sRes, eRes] = await Promise.all([listExerciseSeries('CE', true), listExercises('CE', true)]);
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
    Promise.all([listExerciseSeries('CE', true), listExercises('CE', true)]).then(([sRes, eRes]) => {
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

  const currentQuestion = activeExercise?.questions[questionIndex] ?? null;
  const totalQuestions = activeExercise?.questions.length ?? 0;
  const answeredCount = Object.keys(selectedAnswers).length;
  const unansweredCount = Math.max(0, totalQuestions - answeredCount);
  const progressPct = totalQuestions > 0 ? Math.round((answeredCount / totalQuestions) * 100) : 0;

  const correctionGate = canUnlockCorrection({
    sessionStatus,
    answeredCount,
    serverAuthorized: false,
  });

  function goToQuestion(idx: number) {
    setQuestionIndex(idx);
    setVisitedIndices((prev) => (prev.includes(idx) ? prev : [...prev, idx]));
  }

  function openExercise(ex: Exercise | null, mode: 'training' | 'exam') {
    setActiveExercise(ex);
    setQuestionIndex(0);
    setVisitedIndices([0]);
    setSelectedAnswers({});
    setUnsavedQueue([]);
    setSessionId(null);
    setSessionStatus('idle');
    setConfirmSubmit(false);
    setSessionNotice(null);
    setView(mode);
  }

  async function handleStartSession() {
    setSessionNotice(null);
    setSessionBusy(true);
    const res = await startExamSessionRpc({
      moduleCode: 'CE',
      seriesId: activeExercise?.seriesId ?? null,
      exerciseId: activeExercise?.id ?? null,
    });
    setSessionBusy(false);
    if (res.error || !res.data) {
      setSessionNotice({
        type: 'err',
        text:
          res.error ||
          t('Impossible de démarrer la session d’examen.', 'Could not start exam session.'),
      });
      return;
    }
    setSessionId(res.data.sessionId);
    setSessionStatus('in_progress');
    setSessionNotice({
      type: 'ok',
      text: t(`Session démarrée (${res.data.sessionId}).`, `Session started (${res.data.sessionId}).`),
    });
  }

  const isLocked = sessionStatus === 'submitted' || sessionStatus === 'evaluated';

  async function handleSelectOption(questionId: string, optionId: string) {
    if (isLocked) return;
    setSelectedAnswers((prev) => ({ ...prev, [questionId]: optionId }));
    if (!sessionId) return;
    const res = await saveAnswerRpc({ sessionId, questionId, selectedOptionId: optionId });
    if (res.error) {
      setUnsavedQueue((prev) => (prev.includes(questionId) ? prev : [...prev, questionId]));
      setSessionNotice({
        type: 'err',
        text: t(
          `Réponse conservée en mémoire (non sauvegardée) : ${res.error}`,
          `Response kept in memory (unsaved): ${res.error}`
        ),
      });
    } else {
      setUnsavedQueue((prev) => prev.filter((id) => id !== questionId));
    }
  }

  async function handleSubmitSession() {
    setConfirmSubmit(false);
    if (!sessionId) {
      setSessionNotice({
        type: 'err',
        text: t(
          'Démarrez une session vérifiée avant de soumettre vos réponses.',
          'Start a verified session before submitting.'
        ),
      });
      return;
    }
    if (answeredCount === 0) {
      setSessionNotice({
        type: 'err',
        text: t(
          'Répondez à au moins une question avant de soumettre votre examen.',
          'Answer at least one question before submitting your exam.'
        ),
      });
      return;
    }
    setSessionBusy(true);
    const res = await submitExamSessionRpc(sessionId);
    setSessionBusy(false);
    if (res.error) {
      setSessionNotice({ type: 'err', text: res.error });
      return;
    }
    setSessionStatus('submitted');
    setSessionNotice({
      type: 'ok',
      text: t(
        'Votre session de compréhension écrite a été soumise avec succès.',
        'Your reading session has been submitted successfully.'
      ),
    });
    setSessionId(null);
  }

  async function handleAbandonSession() {
    if (!sessionId) return;
    setSessionBusy(true);
    const res = await abandonExamSessionRpc(sessionId, 'Candidate abandoned CE session');
    setSessionBusy(false);
    if (res.error) {
      setSessionNotice({ type: 'err', text: res.error });
      return;
    }
    setSessionStatus('abandoned');
    setSessionNotice({
      type: 'ok',
      text: t('La session d’examen a été abandonnée.', 'Examination session abandoned.'),
    });
    setSessionId(null);
  }

  const rawDocumentPath = currentQuestion?.documentUrl || activeExercise?.documentUrl || '';
  const signedDocument = useSignedMediaUrl(rawDocumentPath);

  return (
    <AppShell
      variant="candidate"
      breadcrumb={t('Épreuves TCF / CE', 'TCF Modules / CE')}
      sectionTitle="Compréhension écrite"
      action={
        <div className="flex items-center gap-1 rounded-lg bg-[#F1F5F9] p-1">
          {(
            [
              ['library', t('Bibliothèque', 'Library')],
              ['training', t('Entraînement', 'Training')],
              ['exam', t('Examen', 'Exam')],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setView(id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                view === id ? 'bg-white text-[#0B162C] shadow-xs' : 'text-[#475569]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      }
    >
      {view === 'library' ? (
        libraryLoading ? (
          <div className="h-44 animate-pulse rounded-xl bg-[#E8ECF3]" />
        ) : libraryError ? (
          <ErrorState
            title={t(
              'Impossible de charger les séries CE',
              'Unable to load CE series'
            )}
            message={libraryError}
            onRetry={loadLibrary}
            retrying={libraryLoading}
          />
        ) : (
          <ModuleLibraryView
            moduleName="Compréhension écrite"
            series={series}
            exercises={exercises}
            referenceSpecLabel={t(
              `Paramètres de référence : ${MODULE_REFERENCE_SPECS.CE.referenceSeriesCount} séries · ${MODULE_REFERENCE_SPECS.CE.durationMinutes} min · ${MODULE_REFERENCE_SPECS.CE.expectedQuestions} questions`,
              `Reference specs: ${MODULE_REFERENCE_SPECS.CE.referenceSeriesCount} series · ${MODULE_REFERENCE_SPECS.CE.durationMinutes} min · ${MODULE_REFERENCE_SPECS.CE.expectedQuestions} questions`
            )}
            onSelectExercise={(ex, mode) => openExercise(ex, mode)}
            onOpenEmptyWorkspace={(mode) => openExercise(null, mode)}
          />
        )
      ) : (
        <div className="space-y-4">
          {/* Session Control Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E7F0] bg-white px-4 py-3">
            <div className="flex flex-wrap items-center gap-3 text-xs text-[#475569]">
              <span className="rounded bg-[#EFF6FF] px-2 py-0.5 font-semibold text-[#1D56EB]">
                {view === 'exam' ? t('Mode examen', 'Exam mode') : t('Mode entraînement', 'Training mode')}
              </span>
              <span>
                <span className="font-medium text-[#0B162C]">{t('Session :', 'Session:')}</span>{' '}
                <span className="font-mono">{sessionId ?? t('Non démarrée', 'Not started')}</span>
              </span>
              {unsavedQueue.length > 0 ? (
                <span className="text-[#B45309] font-medium">
                  ·{' '}
                  {t(
                    `${unsavedQueue.length} réponse(s) en attente de sauvegarde`,
                    `${unsavedQueue.length} response(s) pending save`
                  )}
                </span>
              ) : null}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {!sessionId ? (
                <button
                  type="button"
                  disabled={sessionBusy}
                  onClick={handleStartSession}
                  className="rounded-lg bg-[#2563EB] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#1D4ED8] disabled:opacity-50 cursor-pointer"
                >
                  {t('Démarrer la session', 'Start Session')}
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    disabled={sessionBusy}
                    onClick={() => setConfirmSubmit(true)}
                    className="rounded-lg bg-[#2563EB] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#1D4ED8] disabled:opacity-50 cursor-pointer"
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

          {confirmSubmit ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-4 py-3 text-xs text-[#1E3A8A]">
              <span>
                {t(
                  `Confirmer la soumission : ${answeredCount} répondue(s), ${unansweredCount} non répondue(s) sur ${totalQuestions}.`,
                  `Confirm submission: ${answeredCount} answered, ${unansweredCount} unanswered out of ${totalQuestions}.`
                )}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmSubmit(false)}
                  className="rounded-md border border-[#93C5FD] bg-white px-3 py-1 font-medium text-[#1E3A8A] cursor-pointer"
                >
                  {t('Annuler', 'Cancel')}
                </button>
                <button
                  type="button"
                  onClick={handleSubmitSession}
                  className="rounded-md bg-[#1D56EB] px-3 py-1 font-semibold text-white cursor-pointer"
                >
                  {t('Confirmer', 'Confirm')}
                </button>
              </div>
            </div>
          ) : null}

          {sessionNotice ? (
            <div
              role={sessionNotice.type === 'err' ? 'alert' : 'status'}
              className={`flex items-start gap-2 rounded-lg border px-3.5 py-2.5 text-xs ${
                sessionNotice.type === 'ok'
                  ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#166534]'
                  : 'border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]'
              }`}
            >
              {sessionNotice.type === 'ok' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              )}
              <span>{sessionNotice.text}</span>
            </div>
          ) : null}

          {/* Timer + Progress */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-12 items-center">
            <div className="md:col-span-5">
              <ExamTimer
                key={`ce-timer-${activeExercise?.id ?? 'empty'}-${activeExercise?.durationSeconds ?? MODULE_REFERENCE_SPECS.CE.durationSeconds}`}
                label={t('Chronomètre de lecture (60 min réf.)', 'Reading Exam Timer (60 min ref.)')}
                initialSeconds={
                  activeExercise?.durationSeconds ?? MODULE_REFERENCE_SPECS.CE.durationSeconds
                }
                compact
              />
            </div>
            <div className="md:col-span-7 rounded-lg border border-[#E2E7F0] bg-white px-4 py-2.5">
              <div className="flex items-center justify-between text-xs text-[#475569] mb-1.5">
                <span className="inline-flex items-center gap-1.5 font-medium text-[#0B162C]">
                  <BookOpen className="w-3.5 h-3.5 text-[#1D56EB]" aria-hidden="true" />
                  <span>
                    {t(
                      `Répondues : ${answeredCount} · Non répondues : ${unansweredCount}`,
                      `Answered: ${answeredCount} · Unanswered: ${unansweredCount}`
                    )}
                  </span>
                </span>
                <span className="font-mono tabular-nums">
                  {totalQuestions > 0 ? `${progressPct}%` : '0%'}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-[#E2E7F0]">
                <div
                  className="h-full rounded-full bg-[#1D56EB] transition-all"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Side Navigation Panel of Questions */}
            <aside className="lg:col-span-2 order-3 lg:order-1">
              <div className="rounded-xl border border-[#E2E7F0] bg-white p-4 lg:sticky lg:top-20 space-y-3">
                <div className="text-xs font-semibold text-[#0B162C]">
                  {t('Questions', 'Questions')}
                </div>
                {totalQuestions > 0 && activeExercise ? (
                  <div className="grid grid-cols-8 sm:grid-cols-10 lg:grid-cols-4 gap-1.5">
                    {activeExercise.questions.map((q, idx) => {
                      const answered = Boolean(selectedAnswers[q.id]);
                      const visited = visitedIndices.includes(idx);
                      const isCurrent = idx === questionIndex;
                      return (
                        <button
                          key={q.id}
                          type="button"
                          onClick={() => goToQuestion(idx)}
                          aria-label={t(`Aller à la question ${idx + 1}`, `Go to question ${idx + 1}`)}
                          className={`h-8 rounded text-[11px] font-mono tabular-nums font-medium border cursor-pointer transition-colors ${
                            isCurrent
                              ? 'border-[#1D56EB] bg-[#1D56EB] text-white'
                              : answered
                                ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#166534]'
                                : visited
                                  ? 'border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8]'
                                  : 'border-[#E2E7F0] bg-[#F8FAFD] text-[#475569] hover:border-[#94A3B8]'
                          }`}
                        >
                          {idx + 1}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-[11px] text-[#64748B] leading-relaxed">
                    {t(
                      'La grille des 39 questions apparaît dès qu’une série est chargée.',
                      'The 39-question grid renders once a series is loaded.'
                    )}
                  </p>
                )}

                <div className="pt-2 border-t border-[#EEF2F7] space-y-1 text-[10px] text-[#64748B]">
                  <div className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-xs bg-[#1D56EB]" />
                    <span>{t('Active', 'Current')}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-xs bg-[#F0FDF4] border border-[#BBF7D0]" />
                    <span>{t('Répondue', 'Answered')}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-xs bg-[#EFF6FF] border border-[#BFDBFE]" />
                    <span>{t('Consultée', 'Visited')}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-xs bg-[#F8FAFD] border border-[#E2E7F0]" />
                    <span>{t('Non répondue', 'Unanswered')}</span>
                  </div>
                </div>
              </div>
            </aside>

            {/* Center: Reading Document Pane */}
            <div className="lg:col-span-6 order-1 lg:order-2 rounded-xl border border-[#E2E7F0] bg-white p-5 min-h-[380px] flex flex-col">
              <div className="flex items-center justify-between border-b border-[#EEF2F7] pb-3">
                <h2 className="font-display text-base font-semibold text-[#0B162C] truncate">
                  {activeExercise
                    ? activeExercise.title
                    : t('Textes et documents de lecture', 'Reading Texts & Documents')}
                </h2>
                <FileText className="w-4 h-4 text-[#64748B] shrink-0" aria-hidden="true" />
              </div>

              {rawDocumentPath ? (
                signedDocument.loading ? (
                  <div className="mt-4 flex-1 flex items-center justify-center rounded-lg border border-[#E2E7F0] bg-[#F8FAFD] p-8 text-xs text-[#64748B]">
                    {t(
                      'Génération du lien sécurisé du document...',
                      'Generating secure document link...'
                    )}
                  </div>
                ) : signedDocument.error || !signedDocument.url ? (
                  <div className="mt-4 flex-1 flex items-center justify-center rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-6">
                    <div className="flex items-start gap-2 text-xs text-[#991B1B]" role="alert">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>
                        {signedDocument.error ||
                          t(
                            'Impossible de charger le document de lecture associé.',
                            'Unable to load the associated reading document.'
                          )}
                      </span>
                    </div>
                  </div>
                ) : (
                  <iframe
                    title={t('Document PDF de lecture', 'Reading document PDF')}
                    src={signedDocument.url}
                    className="mt-4 flex-1 w-full min-h-[420px] rounded-lg border border-[#E2E7F0]"
                  />
                )
              ) : (
                <div className="mt-4 flex-1 flex flex-col items-center justify-center rounded-lg border border-dashed border-[#CBD3E1] bg-[#F8FAFD] p-8 text-center">
                  <FileText className="w-6 h-6 text-[#64748B] mb-2" aria-hidden="true" />
                  <p className="text-sm font-medium text-[#0B162C]">
                    {t('Aucun document de lecture rattaché', 'No reading document attached')}
                  </p>
                  <p className="mt-1 max-w-sm text-xs text-[#64748B] leading-relaxed">
                    {t(
                      'Les textes et documents PDF publiés par l’administration s’afficheront ici dès qu’une série est sélectionnée.',
                      'Published texts and PDF documents will appear here once a series is selected.'
                    )}
                  </p>
                </div>
              )}
            </div>

            {/* Right: Multiple-Choice Questions & Correction Lock */}
            <div className="lg:col-span-4 order-2 lg:order-3 space-y-4">
              <div className="rounded-xl border border-[#E2E7F0] bg-white p-5 space-y-5">
                <div>
                  <div className="flex items-center justify-between text-xs text-[#64748B]">
                    <span className="font-medium">
                      {totalQuestions > 0
                        ? t(
                            `Question ${questionIndex + 1} sur ${totalQuestions}`,
                            `Question ${questionIndex + 1} of ${totalQuestions}`
                          )
                        : 'Question'}
                    </span>
                    {currentQuestion && selectedAnswers[currentQuestion.id] ? (
                      <span className="text-[#166534] font-medium">
                        {t('Répondue', 'Answered')}
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-2 text-sm text-[#0B162C] leading-relaxed">
                    {currentQuestion?.prompt ||
                      t(
                        'Sélectionnez une série publiée de compréhension écrite depuis la bibliothèque.',
                        'Select a published reading series from the Library.'
                      )}
                  </p>
                </div>

                {isLocked ? (
                  <div className="flex items-center gap-2 rounded-lg border border-[#E2E7F0] bg-[#F8FAFD] px-3 py-2 text-xs text-[#475569]">
                    <Lock className="w-3.5 h-3.5 shrink-0 text-[#64748B]" aria-hidden="true" />
                    <span>
                      {t(
                        'Session soumise : les réponses sont verrouillées en lecture seule.',
                        'Session submitted: answers are locked read-only.'
                      )}
                    </span>
                  </div>
                ) : null}

                <div className="space-y-2">
                  {currentQuestion && currentQuestion.options.length > 0 ? (
                    currentQuestion.options.map((opt) => {
                      const selected = selectedAnswers[currentQuestion.id] === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={isLocked}
                          onClick={() => handleSelectOption(currentQuestion.id, opt.id)}
                          className={`flex w-full items-start gap-3 rounded-lg border px-3.5 py-2.5 text-left text-sm transition-colors disabled:opacity-70 disabled:cursor-not-allowed cursor-pointer ${
                            selected
                              ? 'border-[#1D56EB] bg-[#EFF6FF] text-[#0B162C] font-medium'
                              : 'border-[#E2E7F0] bg-white text-[#334155] hover:bg-[#F8FAFD]'
                          }`}
                        >
                          <span className="font-mono text-xs font-semibold text-[#1D56EB] mt-0.5">
                            {opt.label}
                          </span>
                          <span>{opt.text}</span>
                        </button>
                      );
                    })
                  ) : (
                    <div className="rounded-lg border border-dashed border-[#CBD3E1] p-4 text-xs text-[#64748B]">
                      {t(
                        'Les propositions à choix multiples s’afficheront à partir de la question importée.',
                        'Multiple-choice options load from the imported exercise record.'
                      )}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between pt-4 border-t border-[#EEF2F7]">
                  <button
                    type="button"
                    disabled={questionIndex <= 0}
                    onClick={() => goToQuestion(Math.max(0, questionIndex - 1))}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD3E1] px-3 py-2 text-xs font-medium text-[#0B162C] disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t('Précédent', 'Previous')}</span>
                  </button>
                  <button
                    type="button"
                    disabled={totalQuestions === 0 || questionIndex >= totalQuestions - 1}
                    onClick={() => goToQuestion(Math.min(totalQuestions - 1, questionIndex + 1))}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D56EB] px-3 py-2 text-xs font-medium text-white disabled:opacity-40 cursor-pointer"
                  >
                    <span>{t('Suivant', 'Next')}</span>
                    <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="flex items-start gap-2.5 rounded-xl border border-[#E2E7F0] bg-[#F8FAFD] px-4 py-3 text-xs text-[#475569]">
                <Lock className="w-4 h-4 shrink-0 text-[#64748B] mt-0.5" aria-hidden="true" />
                <div>
                  <div className="font-semibold text-[#0B162C]">
                    {t('Correction protégée', 'Protected correction')}
                  </div>
                  <p className="mt-0.5 leading-relaxed">
                    {t(correctionGate.reasonFr, correctionGate.reasonEn)}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
