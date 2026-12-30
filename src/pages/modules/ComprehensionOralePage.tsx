import { useCallback, useEffect, useState } from 'react';
import {
  Headphones,
  Image as ImageIcon,
  ChevronLeft,
  ChevronRight,
  Volume2,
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

export function ComprehensionOralePage() {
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
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, string>>({});
  const [unsavedQueue, setUnsavedQueue] = useState<string[]>([]);
  const [audioPlaybackError, setAudioPlaybackError] = useState(false);
  const [imageLoadError, setImageLoadError] = useState(false);

  const loadLibrary = useCallback(async () => {
    if (!isConfigured) return;
    setLibraryLoading(true);
    setLibraryError(null);
    const [sRes, eRes] = await Promise.all([listExerciseSeries('CO', true), listExercises('CO', true)]);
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
    Promise.all([listExerciseSeries('CO', true), listExercises('CO', true)]).then(([sRes, eRes]) => {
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
  const progressPct = totalQuestions > 0 ? Math.round((answeredCount / totalQuestions) * 100) : 0;

  const correctionGate = canUnlockCorrection({
    sessionStatus,
    answeredCount,
    serverAuthorized: false,
  });

  function openExercise(ex: Exercise | null, mode: 'training' | 'exam') {
    setActiveExercise(ex);
    setQuestionIndex(0);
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
      moduleCode: 'CO',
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
    const res = await saveAnswerRpc({
      sessionId,
      questionId,
      selectedOptionId: optionId,
    });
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
          'Sélectionnez au moins une réponse avant de soumettre la session.',
          'Select at least one answer before submitting the session.'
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
        'Votre session de compréhension orale a été soumise avec succès.',
        'Your listening session has been submitted successfully.'
      ),
    });
    setSessionId(null);
  }

  async function handleAbandonSession() {
    if (!sessionId) return;
    setSessionBusy(true);
    const res = await abandonExamSessionRpc(sessionId, 'Candidate abandoned CO session');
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

  const rawAudioPath = currentQuestion?.audioUrl || activeExercise?.audioUrl || '';
  const rawImagePath = currentQuestion?.imageUrl || activeExercise?.imageUrl || '';
  const signedAudio = useSignedMediaUrl(rawAudioPath);
  const signedImage = useSignedMediaUrl(rawImagePath);

  useEffect(() => {
    setAudioPlaybackError(false);
  }, [rawAudioPath, signedAudio.url]);

  useEffect(() => {
    setImageLoadError(false);
  }, [rawImagePath, signedImage.url]);

  return (
    <AppShell
      variant="candidate"
      breadcrumb={t('Épreuves TCF / CO', 'TCF Modules / CO')}
      sectionTitle="Compréhension orale"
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
              'Impossible de charger les séries CO',
              'Unable to load CO series'
            )}
            message={libraryError}
            onRetry={loadLibrary}
            retrying={libraryLoading}
          />
        ) : (
          <ModuleLibraryView
            moduleName="Compréhension orale"
            series={series}
            exercises={exercises}
            referenceSpecLabel={t(
              `Format de référence : ${MODULE_REFERENCE_SPECS.CO.durationMinutes} minutes · ${MODULE_REFERENCE_SPECS.CO.expectedQuestions} questions`,
              `Reference format: ${MODULE_REFERENCE_SPECS.CO.durationMinutes} minutes · ${MODULE_REFERENCE_SPECS.CO.expectedQuestions} questions`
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
                    {t('Valider et soumettre', 'Submit Session')}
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

          {/* Inline Submission Confirmation */}
          {confirmSubmit ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-4 py-3 text-xs text-[#1E3A8A]">
              <span>
                {t(
                  `Confirmer la soumission : ${answeredCount} question(s) répondue(s) sur ${totalQuestions}. Cette action verrouillera votre tentative.`,
                  `Confirm submission: ${answeredCount} answered out of ${totalQuestions}. This will lock your attempt.`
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
                  {t('Confirmer la soumission', 'Confirm submit')}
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
                key={`co-timer-${activeExercise?.id ?? 'empty'}-${activeExercise?.durationSeconds ?? MODULE_REFERENCE_SPECS.CO.durationSeconds}`}
                label={
                  view === 'exam'
                    ? t('Chronomètre d’examen', 'Exam Timer')
                    : t('Chronomètre d’entraînement', 'Training Timer')
                }
                initialSeconds={
                  activeExercise?.durationSeconds ?? MODULE_REFERENCE_SPECS.CO.durationSeconds
                }
                compact
              />
            </div>
            <div className="md:col-span-7 rounded-lg border border-[#E2E7F0] bg-white px-4 py-2.5">
              <div className="flex items-center justify-between text-xs text-[#475569] mb-1.5">
                <span className="font-medium text-[#0B162C]">
                  {t('Progression', 'Progress')}
                </span>
                <span className="font-mono tabular-nums">
                  {answeredCount} / {totalQuestions} ({progressPct}%)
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
            {/* Left: Audio & Associated Image Stage */}
            <div className="lg:col-span-7 space-y-4">
              <div className="rounded-xl border border-[#E2E7F0] bg-white p-5 sm:p-6 space-y-5">
                <div className="flex items-center justify-between gap-4 border-b border-[#EEF2F7] pb-3.5">
                  <div className="min-w-0">
                    <div className="text-xs font-mono text-[#64748B] truncate">
                      {activeExercise
                        ? activeExercise.title
                        : t('Espace d’écoute audio', 'Audio Listening Workspace')}
                    </div>
                    <h2 className="mt-0.5 font-display text-lg font-semibold text-[#0B162C]">
                      {currentQuestion
                        ? t(
                            `Question ${questionIndex + 1} sur ${totalQuestions}`,
                            `Question ${questionIndex + 1} of ${totalQuestions}`
                          )
                        : t(
                            'En attente d’une question audio importée',
                            'Awaiting imported audio question'
                          )}
                    </h2>
                  </div>
                  <Headphones className="w-5 h-5 text-[#2563EB] shrink-0" aria-hidden="true" />
                </div>

                {/* Associated image slot */}
                <div className="flex min-h-[190px] items-center justify-center rounded-lg border border-[#E2E7F0] bg-[#F8FAFD] p-4">
                  {rawImagePath ? (
                    signedImage.loading ? (
                      <span className="text-xs text-[#64748B]">
                        {t('Chargement sécurisé du visuel...', 'Loading visual securely...')}
                      </span>
                    ) : signedImage.error || imageLoadError || !signedImage.url ? (
                      <div
                        role="alert"
                        className="flex items-start gap-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#991B1B]"
                      >
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                        <span>
                          {signedImage.error ||
                            t(
                              'Impossible de charger l’image associée à cette question.',
                              'Unable to load the image associated with this question.'
                            )}
                        </span>
                      </div>
                    ) : (
                      <img
                        src={signedImage.url}
                        alt={t('Visuel associé à la question', 'Associated listening visual')}
                        referrerPolicy="no-referrer"
                        onError={() => setImageLoadError(true)}
                        className="max-h-72 w-auto rounded-md object-contain"
                      />
                    )
                  ) : (
                    <div className="flex flex-col items-center gap-2 text-center text-[#64748B]">
                      <ImageIcon className="w-6 h-6" aria-hidden="true" />
                      <span className="text-xs max-w-xs">
                        {t(
                          'L’image éventuellement associée à cette question s’affichera automatiquement ici.',
                          'Any image associated with this question loads automatically here.'
                        )}
                      </span>
                    </div>
                  )}
                </div>

                {/* Audio playback panel */}
                <div className="rounded-lg border border-[#E2E7F0] bg-[#F8FAFD] p-4">
                  <div className="flex items-center justify-between gap-2 text-xs font-medium text-[#334155] mb-2">
                    <span className="inline-flex items-center gap-2">
                      <Volume2 className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                      <span>{t('Lecteur audio intégré', 'Integrated Audio Player')}</span>
                    </span>
                    <span className="font-mono text-[10px] text-[#64748B]">
                      {currentQuestion?.audioUrl
                        ? t('Piste de la question', 'Question track')
                        : activeExercise?.audioUrl
                          ? t('Piste de la série', 'Series track')
                          : t('Aucun audio chargé', 'No audio loaded')}
                    </span>
                  </div>
                  {rawAudioPath ? (
                    signedAudio.loading ? (
                      <p className="text-xs text-[#64748B]">
                        {t('Génération du lien audio sécurisé...', 'Generating secure audio link...')}
                      </p>
                    ) : signedAudio.error || audioPlaybackError || !signedAudio.url ? (
                      <div
                        role="alert"
                        className="flex items-start gap-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#991B1B]"
                      >
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                        <span>
                          {signedAudio.error ||
                            t(
                              'Impossible de lire le fichier audio associé à cette question.',
                              'Unable to play the audio file associated with this question.'
                            )}
                        </span>
                      </div>
                    ) : (
                      <audio
                        controls
                        src={signedAudio.url}
                        onError={() => setAudioPlaybackError(true)}
                        className="w-full"
                      />
                    )
                  ) : (
                    <p className="text-xs text-[#64748B]">
                      {t(
                        'Aucun fichier audio n’est associé pour le moment. Sélectionnez une série publiée dès qu’elle est disponible dans Supabase.',
                        'No audio file attached yet. Select a published series once available in Supabase.'
                      )}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Right: Question Options, Mini Navigator & Correction Lock */}
            <div className="lg:col-span-5 space-y-4">
              <div className="rounded-xl border border-[#E2E7F0] bg-white p-5 sm:p-6 space-y-5">
                <div>
                  <div className="text-xs font-medium text-[#64748B]">
                    {t('Énoncé de la question', 'Question Prompt')}
                  </div>
                  <p className="mt-2 text-sm text-[#0B162C] leading-relaxed">
                    {currentQuestion?.prompt ||
                      t(
                        'Sélectionnez une série publiée de compréhension orale depuis la bibliothèque.',
                        'Select a published listening series from the Library.'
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
                          className={`flex w-full items-start gap-3 rounded-lg border px-4 py-3 text-left text-sm transition-colors disabled:opacity-70 disabled:cursor-not-allowed cursor-pointer ${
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
                        'Les propositions de réponse (A, B, C, D) s’afficheront à partir de la question importée.',
                        'Multiple-choice options (A, B, C, D) will render from the imported question record.'
                      )}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between pt-4 border-t border-[#EEF2F7]">
                  <button
                    type="button"
                    disabled={questionIndex <= 0}
                    onClick={() => setQuestionIndex((i) => Math.max(0, i - 1))}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD3E1] px-3.5 py-2 text-xs font-medium text-[#0B162C] disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t('Précédent', 'Previous')}</span>
                  </button>
                  <span className="font-mono tabular-nums text-xs text-[#64748B]">
                    {totalQuestions > 0 ? `${questionIndex + 1} / ${totalQuestions}` : '0 / 0'}
                  </span>
                  <button
                    type="button"
                    disabled={totalQuestions === 0 || questionIndex >= totalQuestions - 1}
                    onClick={() => setQuestionIndex((i) => Math.min(totalQuestions - 1, i + 1))}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D56EB] px-3.5 py-2 text-xs font-medium text-white disabled:opacity-40 cursor-pointer"
                  >
                    <span>{t('Suivant', 'Next')}</span>
                    <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Compact question jump grid */}
              {totalQuestions > 0 && activeExercise ? (
                <div className="rounded-xl border border-[#E2E7F0] bg-white p-4">
                  <div className="text-xs font-semibold text-[#0B162C] mb-2.5">
                    {t('Navigation des questions', 'Question navigator')}
                  </div>
                  <div className="grid grid-cols-8 sm:grid-cols-10 gap-1.5">
                    {activeExercise.questions.map((q, idx) => {
                      const answered = Boolean(selectedAnswers[q.id]);
                      const isCurrent = idx === questionIndex;
                      return (
                        <button
                          key={q.id}
                          type="button"
                          onClick={() => setQuestionIndex(idx)}
                          className={`h-7 rounded text-[11px] font-mono tabular-nums font-medium border cursor-pointer transition-colors ${
                            isCurrent
                              ? 'border-[#1D56EB] bg-[#1D56EB] text-white'
                              : answered
                                ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#166534]'
                                : 'border-[#E2E7F0] bg-[#F8FAFD] text-[#475569] hover:border-[#94A3B8]'
                          }`}
                        >
                          {idx + 1}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : null}

              {/* Strict correction lock card */}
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
