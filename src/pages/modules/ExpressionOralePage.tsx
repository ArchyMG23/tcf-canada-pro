import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Mic,
  Square,
  Upload,
  AlertCircle,
  CheckCircle2,
  Trash2,
  Lock,
  FileText,
  ExternalLink,
  ClipboardCheck,
  MessageSquare,
} from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { ErrorState } from '../../components/shared/ErrorState';
import { ExamTimer } from '../../components/shared/ExamTimer';
import { ModuleLibraryView } from './ModuleLibraryShell';
import { EO_TASK_TIMING_DEFAULTS, MODULE_REFERENCE_SPECS } from '../../config/constants';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useSignedMediaMap, useSignedMediaUrl } from '../../hooks/useSignedMediaUrl';
import { listExercises, listExerciseSeries } from '../../services/supabase/database';
import { uploadOralRecording } from '../../services/supabase/storage';
import {
  abandonExamSessionRpc,
  canUnlockCorrection,
  saveAnswerRpc,
  startExamSessionRpc,
  submitExamSessionRpc,
} from '../../services/supabase/examSessions';
import { requestOralAutomatedEvaluation } from '../../services/evaluation/oralEvaluation';
import type { Exercise, ExerciseSeries } from '../../types';

type LocalSessionStatus = 'idle' | 'in_progress' | 'submitted' | 'evaluated' | 'abandoned';

export function ExpressionOralePage() {
  const { user, isConfigured } = useAuth();
  const { t } = useLanguage();
  const [view, setView] = useState<'library' | 'training' | 'exam'>('library');
  const [taskFilter, setTaskFilter] = useState<'ALL' | 1 | 2 | 3>('ALL');
  const [selectedTask, setSelectedTask] = useState<1 | 2 | 3>(1);
  const [examinerTab, setExaminerTab] = useState<'prompt' | 'resources' | 'correction'>('prompt');
  const [series, setSeries] = useState<ExerciseSeries[]>([]);
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [libraryLoading, setLibraryLoading] = useState(false);
  const [libraryError, setLibraryError] = useState<string | null>(null);
  const [activeExercise, setActiveExercise] = useState<Exercise | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [sessionStatus, setSessionStatus] = useState<LocalSessionStatus>('idle');
  const [sessionBusy, setSessionBusy] = useState(false);
  const [confirmSubmit, setConfirmSubmit] = useState(false);

  const [isRecording, setIsRecording] = useState(false);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [savedPaths, setSavedPaths] = useState<Partial<Record<1 | 2 | 3, string>>>({});
  const [micError, setMicError] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [evalNotice, setEvalNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [promptImageError, setPromptImageError] = useState(false);
  const [examinerAudioError, setExaminerAudioError] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  const loadLibrary = useCallback(async () => {
    if (!isConfigured) return;
    setLibraryLoading(true);
    setLibraryError(null);
    const [sRes, eRes] = await Promise.all([listExerciseSeries('EO', true), listExercises('EO', true)]);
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
    Promise.all([listExerciseSeries('EO', true), listExercises('EO', true)]).then(([sRes, eRes]) => {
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

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
      if (recordedUrl) URL.revokeObjectURL(recordedUrl);
    };
  }, [recordedUrl]);

  const savedTaskCount = ([1, 2, 3] as const).filter((n) => Boolean(savedPaths[n])).length;
  const hasUnsavedRecording = Boolean(recordedBlob && !savedPaths[selectedTask]);
  const isLocked = sessionStatus === 'submitted' || sessionStatus === 'evaluated';

  const correctionGate = canUnlockCorrection({
    sessionStatus,
    answeredCount: savedTaskCount,
    serverAuthorized: false,
  });

  function openWorkspace(ex: Exercise | null, mode: 'training' | 'exam') {
    setActiveExercise(ex);
    if (ex?.taskNumber) setSelectedTask(ex.taskNumber);
    setSessionId(null);
    setSessionStatus('idle');
    setConfirmSubmit(false);
    setSaveStatus(null);
    setEvalNotice(null);
    setExaminerTab('prompt');
    setView(mode);
  }

  async function handleStartSession() {
    setSaveStatus(null);
    setConfirmSubmit(false);
    setSessionBusy(true);
    const res = await startExamSessionRpc({
      moduleCode: 'EO',
      seriesId: activeExercise?.seriesId ?? null,
      exerciseId: activeExercise?.id ?? null,
    });
    setSessionBusy(false);
    if (res.error || !res.data) {
      setSaveStatus({
        type: 'err',
        text:
          res.error ||
          t('Impossible de démarrer la session orale.', 'Could not start oral session.'),
      });
      return;
    }
    setSessionId(res.data.sessionId);
    setSessionStatus('in_progress');
    setSaveStatus({
      type: 'ok',
      text: t(
        `Session orale démarrée (${res.data.sessionId}).`,
        `Oral session started (${res.data.sessionId}).`
      ),
    });
  }

  async function handleSubmitSession() {
    if (!sessionId) return;
    if (savedTaskCount === 0) {
      setConfirmSubmit(false);
      setSaveStatus({
        type: 'err',
        text: t(
          'Impossible de soumettre sans enregistrement sauvegardé. Cliquez d’abord sur « Sauvegarder mon enregistrement ».',
          'Cannot submit without a saved recording. Click Save Recording Privately first.'
        ),
      });
      return;
    }
    setSessionBusy(true);
    const res = await submitExamSessionRpc(sessionId);
    setSessionBusy(false);
    setConfirmSubmit(false);
    if (res.error) {
      setSaveStatus({ type: 'err', text: res.error });
      return;
    }
    setSessionStatus('submitted');
    setSaveStatus({
      type: 'ok',
      text: t(
        'Votre session d’expression orale a été soumise.',
        'Oral examination session submitted.'
      ),
    });
    setSessionId(null);
  }

  async function handleAbandonSession() {
    if (!sessionId) return;
    setSessionBusy(true);
    const res = await abandonExamSessionRpc(sessionId, 'Candidate abandoned EO session');
    setSessionBusy(false);
    setConfirmSubmit(false);
    if (res.error) {
      setSaveStatus({ type: 'err', text: res.error });
      return;
    }
    setSessionStatus('abandoned');
    setSaveStatus({
      type: 'ok',
      text: t(
        'La session d’expression orale a été abandonnée.',
        'Oral examination session abandoned.'
      ),
    });
    setSessionId(null);
  }

  async function startRecording() {
    if (isLocked) return;
    setMicError(null);
    setSaveStatus(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setMicError(
        t(
          'L’enregistrement audio n’est pas pris en charge par votre navigateur.',
          'Microphone recording is not supported in this browser environment.'
        )
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];

      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        if (recordedUrl) URL.revokeObjectURL(recordedUrl);
        const url = URL.createObjectURL(blob);
        setRecordedBlob(blob);
        setRecordedUrl(url);
        stream.getTracks().forEach((track) => track.stop());
      };

      recorder.start();
      setIsRecording(true);
      setRecordingSeconds(0);
      timerRef.current = window.setInterval(() => {
        setRecordingSeconds((prev) => prev + 1);
      }, 1000);
    } catch {
      setMicError(
        t(
          'L’accès au microphone a été refusé ou aucun périphérique audio n’est détecté.',
          'Microphone permission was denied or no audio input device is available.'
        )
      );
    }
  }

  function stopRecording() {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  }

  function clearRecording() {
    if (isLocked) return;
    if (recordedUrl) URL.revokeObjectURL(recordedUrl);
    setRecordedBlob(null);
    setRecordedUrl(null);
    setRecordingSeconds(0);
    setSaveStatus(null);
  }

  async function handleSaveRecording() {
    if (isLocked) return;
    setSaveStatus(null);
    if (!recordedBlob) return;
    if (!user || !isConfigured) {
      setSaveStatus({
        type: 'err',
        text: t(
          'La sauvegarde d’un enregistrement oral nécessite une session connectée.',
          'Uploading oral recordings requires an active connected session.'
        ),
      });
      return;
    }
    setSaving(true);
    const uploadRes = await uploadOralRecording({
      userId: user.id,
      sessionId,
      taskNumber: selectedTask,
      audioBlob: recordedBlob,
    });
    if (uploadRes.error || !uploadRes.data) {
      setSaving(false);
      setSaveStatus({
        type: 'err',
        text: uploadRes.error || t('Échec de l’envoi de l’enregistrement.', 'Upload failed.'),
      });
      return;
    }

    const storagePath = uploadRes.data.path;

    if (sessionId) {
      const saveRes = await saveAnswerRpc({
        sessionId,
        questionId: null,
        taskNumber: selectedTask,
        audioStoragePath: storagePath,
      });
      setSaving(false);
      if (saveRes.error) {
        setSaveStatus({
          type: 'err',
          text: t(
            `Enregistrement envoyé, mais non associé à la session : ${saveRes.error}`,
            `Audio uploaded (${storagePath}) but failed to link with session: ${saveRes.error}`
          ),
        });
        return;
      }
      setSavedPaths((prev) => ({ ...prev, [selectedTask]: storagePath }));
      setSaveStatus({
        type: 'ok',
        text: t(
          `Enregistrement sauvegardé de façon privée et associé à la session ${sessionId}.`,
          `Recording saved privately and linked to session ${sessionId}.`
        ),
      });
      return;
    }

    setSaving(false);
    setSavedPaths((prev) => ({ ...prev, [selectedTask]: storagePath }));
    setSaveStatus({
      type: 'ok',
      text: t(
        'Enregistrement sauvegardé dans votre espace privé.',
        `Recording saved privately (${storagePath}).`
      ),
    });
  }

  async function handleRequestEvaluation() {
    const path = savedPaths[selectedTask];
    if (!path || !sessionId) {
      setEvalNotice(
        t(
          'Une session active et un enregistrement sauvegardé sont requis avant de demander une évaluation.',
          'An active session and a saved recording are required before requesting an evaluation.'
        )
      );
      return;
    }
    const res = await requestOralAutomatedEvaluation({
      sessionId,
      taskNumber: selectedTask,
      audioStoragePath: path,
    });
    setEvalNotice(
      res.error ||
        t('Évaluation non disponible pour le moment.', 'Evaluation currently unavailable.')
    );
  }

  const timingDefault = EO_TASK_TIMING_DEFAULTS[selectedTask];
  const taskPrepSeconds =
    activeExercise?.taskNumber === selectedTask && activeExercise?.preparationSeconds !== null
      ? (activeExercise.preparationSeconds ?? timingDefault.prepSeconds)
      : timingDefault.prepSeconds;
  const taskResponseSeconds =
    activeExercise?.taskNumber === selectedTask && activeExercise?.durationSeconds !== null
      ? (activeExercise.durationSeconds ?? timingDefault.responseSeconds)
      : timingDefault.responseSeconds;

  const progressPct = Math.round((savedTaskCount / 3) * 100);
  const referenceResources = activeExercise?.resources ?? [];
  const isExamMode = view === 'exam';
  const signedPromptImage = useSignedMediaUrl(activeExercise?.imageUrl);
  const signedExaminerAudio = useSignedMediaUrl(activeExercise?.audioUrl);
  const resourcePaths = [
    ...(activeExercise?.documentUrl ? [activeExercise.documentUrl] : []),
    ...referenceResources.map((r) => r.url),
  ];
  const signedResources = useSignedMediaMap(resourcePaths);

  useEffect(() => {
    setPromptImageError(false);
  }, [activeExercise?.imageUrl, signedPromptImage.url]);

  useEffect(() => {
    setExaminerAudioError(false);
  }, [activeExercise?.audioUrl, signedExaminerAudio.url]);

  return (
    <AppShell
      variant="candidate"
      breadcrumb={t('Épreuves TCF / EO', 'TCF Modules / EO')}
      sectionTitle="Expression orale"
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
                  : t(`Tâche ${task}`, `Task ${task}`)}
              </button>
            ))}
          </div>

          {libraryLoading ? (
            <div className="h-44 animate-pulse rounded-xl bg-[#E8ECF3]" />
          ) : libraryError ? (
            <ErrorState
              title={t(
                'Impossible de charger les séries EO',
                'Unable to load EO series'
              )}
              message={libraryError}
              onRetry={loadLibrary}
              retrying={libraryLoading}
            />
          ) : (
            <ModuleLibraryView
              moduleName="Expression orale"
              series={series}
              exercises={exercises}
              taskFilter={taskFilter}
              referenceSpecLabel={t(
                `Format de référence : 3 tâches · ${MODULE_REFERENCE_SPECS.EO.durationMinutes} min`,
                `Reference format: 3 tasks · ${MODULE_REFERENCE_SPECS.EO.durationMinutes} min`
              )}
              onSelectExercise={(ex, mode) => openWorkspace(ex, mode)}
              onOpenEmptyWorkspace={(mode) => openWorkspace(null, mode)}
            />
          )}
        </div>
      ) : (
        <div className="space-y-5">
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
                  `Progression : ${savedTaskCount} / 3 tâches enregistrées`,
                  `Progress: ${savedTaskCount} / 3 tasks saved`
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
                      `Confirmer la soumission (${savedTaskCount} tâche(s) sauvegardée(s)) ?${hasUnsavedRecording ? ' Attention : votre dernier enregistrement n’est pas encore sauvegardé.' : ''}`,
                      `Confirm submission (${savedTaskCount} saved task(s))?${hasUnsavedRecording ? ' Warning: your latest recording is not saved yet.' : ''}`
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

          {/* Task Tabs + Dual Timers */}
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-1 rounded-lg bg-white border border-[#E2E7F0] p-1 w-fit">
              {([1, 2, 3] as const).map((taskNum) => {
                const isSaved = Boolean(savedPaths[taskNum]);
                return (
                  <button
                    key={taskNum}
                    type="button"
                    onClick={() => {
                      setSelectedTask(taskNum);
                      setSaveStatus(null);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                      selectedTask === taskNum
                        ? 'bg-[#1D56EB] text-white'
                        : 'text-[#475569] hover:text-[#0B162C]'
                    }`}
                  >
                    <span>{t(`Tâche ${taskNum}`, `Task ${taskNum}`)}</span>
                    {isSaved ? (
                      <CheckCircle2
                        className={`w-3.5 h-3.5 ${
                          selectedTask === taskNum ? 'text-white' : 'text-[#16A34A]'
                        }`}
                        aria-hidden="true"
                      />
                    ) : null}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <ExamTimer
                key={`eo-prep-${activeExercise?.id ?? 'empty'}-${selectedTask}-${taskPrepSeconds}`}
                label={t('Temps de préparation', 'Preparation Timer')}
                initialSeconds={taskPrepSeconds}
                compact
              />
              <ExamTimer
                key={`eo-resp-${activeExercise?.id ?? 'empty'}-${selectedTask}-${taskResponseSeconds}`}
                label={t('Temps de parole', 'Response Timer')}
                initialSeconds={taskResponseSeconds}
                compact
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Examiner / Prompt / Resources / Correction Panel */}
            <div className="lg:col-span-6 rounded-xl border border-[#1A3056] bg-[#0B162C] p-6 text-white flex flex-col justify-between min-h-[340px]">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#1A3056]">
                  <div className="inline-flex items-center gap-1.5 text-xs font-mono text-[#93C5FD]">
                    <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      {t(
                        `Examinateur · Tâche ${selectedTask}`,
                        `Examiner · Task ${selectedTask}`
                      )}
                    </span>
                  </div>

                  <div className="flex items-center gap-1 rounded-md bg-[#132344] p-0.5 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setExaminerTab('prompt')}
                      className={`rounded px-2.5 py-1 cursor-pointer ${
                        examinerTab === 'prompt'
                          ? 'bg-[#1D56EB] text-white font-medium'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {t('Consignes', 'Prompt')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setExaminerTab('resources')}
                      className={`rounded px-2.5 py-1 cursor-pointer ${
                        examinerTab === 'resources'
                          ? 'bg-[#1D56EB] text-white font-medium'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {t('Ressources', 'Resources')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setExaminerTab('correction')}
                      className={`rounded px-2.5 py-1 cursor-pointer ${
                        examinerTab === 'correction'
                          ? 'bg-[#1D56EB] text-white font-medium'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {t('Modèle', 'Model')}
                    </button>
                  </div>
                </div>

                {examinerTab === 'prompt' ? (
                  <div className="mt-4">
                    <h2 className="font-display text-lg sm:text-xl font-semibold text-white">
                      {activeExercise
                        ? activeExercise.title
                        : t('Consigne d’expression orale importée', 'Imported oral subject prompt')}
                    </h2>
                    <div className="mt-2 text-[11px] font-mono text-slate-400">
                      {selectedTask === 1
                        ? t(
                            'Entretien dirigé · sans préparation · env. 2 min',
                            'Guided interview · no prep · approx. 2 min'
                          )
                        : selectedTask === 2
                          ? t(
                              'Exercice en interaction · 2 min préparation · 3 min 30 parole',
                              'Interactive exercise · 2 min prep · 3 min 30 speaking'
                            )
                          : t(
                              'Expression d’un point de vue · sans préparation · env. 4 min 30',
                              'Expressing a viewpoint · no prep · approx. 4 min 30'
                            )}
                    </div>
                    <p className="mt-4 text-sm text-slate-200 leading-relaxed whitespace-pre-wrap">
                      {activeExercise?.instructions ||
                        t(
                          'Aucune consigne n’est chargée pour le moment. Les sujets officiels, ressources associées et pistes audio de référence sont publiés par les administrateurs.',
                          'No oral examination instruction has been loaded. Administrators publish prompt cards, resources, and reference audio inside the Content Manager.'
                        )}
                    </p>
                    {activeExercise?.imageUrl ? (
                      signedPromptImage.loading ? (
                        <div className="mt-4 rounded-lg border border-[#1A3056] bg-[#0F1E3A] p-4 text-xs text-slate-300">
                          {t('Chargement sécurisé du visuel...', 'Loading visual securely...')}
                        </div>
                      ) : signedPromptImage.error || promptImageError || !signedPromptImage.url ? (
                        <div
                          role="alert"
                          className="mt-4 flex items-start gap-2 rounded-lg border border-[#7F1D1D] bg-[#450A0A]/60 px-3.5 py-2.5 text-xs text-[#FECACA]"
                        >
                          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                          <span>
                            {signedPromptImage.error ||
                              t(
                                'Impossible de charger le support visuel de cette tâche.',
                                'Unable to load the visual prompt for this task.'
                              )}
                          </span>
                        </div>
                      ) : (
                        <img
                          src={signedPromptImage.url}
                          alt={t('Support visuel de la tâche', 'Task visual prompt')}
                          onError={() => setPromptImageError(true)}
                          className="mt-4 max-h-56 w-full rounded-lg border border-[#1A3056] object-contain bg-[#0F1E3A]"
                        />
                      )
                    ) : null}
                  </div>
                ) : examinerTab === 'resources' ? (
                  <div className="mt-4 space-y-3">
                    {activeExercise?.documentUrl ? (
                      (() => {
                        const docState = signedResources[activeExercise.documentUrl];
                        if (docState?.loading || !docState) {
                          return (
                            <div className="rounded-lg border border-[#243B67] bg-[#132344] px-3.5 py-2.5 text-xs text-slate-300">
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
                              className="flex items-start gap-2 rounded-lg border border-[#7F1D1D] bg-[#450A0A]/60 px-3.5 py-2.5 text-xs text-[#FECACA]"
                            >
                              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                              <span>
                                {docState.error ||
                                  t(
                                    'Document principal inaccessible.',
                                    'Primary document unavailable.'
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
                            className="flex items-center justify-between gap-2 rounded-lg border border-[#243B67] bg-[#132344] px-3.5 py-2.5 text-xs text-slate-100 hover:border-[#3B82F6]"
                          >
                            <span className="inline-flex items-center gap-2 truncate">
                              <FileText className="w-4 h-4 text-[#93C5FD] shrink-0" aria-hidden="true" />
                              <span className="truncate">
                                {t('Document principal associé', 'Primary attached document')}
                              </span>
                            </span>
                            <ExternalLink className="w-3.5 h-3.5 shrink-0 text-[#93C5FD]" aria-hidden="true" />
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
                            className="rounded-lg border border-[#243B67] bg-[#132344] px-3.5 py-2.5 text-xs text-slate-300"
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
                            className="flex items-start gap-2 rounded-lg border border-[#7F1D1D] bg-[#450A0A]/60 px-3.5 py-2.5 text-xs text-[#FECACA]"
                          >
                            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                            <span>
                              {res.label} : {resState.error || t('média inaccessible.', 'media unavailable.')}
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
                          className="flex items-center justify-between gap-2 rounded-lg border border-[#243B67] bg-[#132344] px-3.5 py-2.5 text-xs text-slate-100 hover:border-[#3B82F6]"
                        >
                          <span className="inline-flex items-center gap-2 truncate">
                            <FileText className="w-4 h-4 text-[#93C5FD] shrink-0" aria-hidden="true" />
                            <span className="truncate">{res.label}</span>
                          </span>
                          <span className="font-mono text-[10px] uppercase text-slate-400">
                            {res.type}
                          </span>
                        </a>
                      );
                    })}

                    {!activeExercise?.documentUrl && referenceResources.length === 0 ? (
                      <p className="text-xs text-slate-300 leading-relaxed">
                        {t(
                          'Aucune ressource complémentaire n’est associée à ce sujet pour le moment.',
                          'No additional resources are attached to this prompt yet.'
                        )}
                      </p>
                    ) : null}
                  </div>
                ) : (
                  <div className="mt-4">
                    {!correctionGate.allowed || isExamMode ? (
                      <div className="rounded-lg border border-[#243B67] bg-[#132344] p-4 flex items-start gap-3">
                        <Lock className="w-4 h-4 text-[#93C5FD] shrink-0 mt-0.5" aria-hidden="true" />
                        <div className="text-xs text-slate-200 leading-relaxed">
                          <div className="font-medium text-white">
                            {t('Réponse modèle verrouillée', 'Model response locked')}
                          </div>
                          <p className="mt-1 text-slate-300">
                            {isExamMode
                              ? t(
                                  'En mode examen, la réponse modèle reste strictement masquée pendant toute la durée de l’épreuve.',
                                  'In exam mode, the model response remains strictly hidden during the test.'
                                )
                              : t(correctionGate.reasonFr, correctionGate.reasonEn)}
                          </p>
                        </div>
                      </div>
                    ) : activeExercise?.modelResponse ? (
                      <p className="text-sm text-slate-200 leading-relaxed whitespace-pre-wrap">
                        {activeExercise.modelResponse}
                      </p>
                    ) : (
                      <p className="text-xs text-slate-300">
                        {t(
                          'Aucune réponse modèle n’a été publiée pour ce sujet.',
                          'No model response has been published for this prompt.'
                        )}
                      </p>
                    )}
                  </div>
                )}
              </div>

              {activeExercise?.audioUrl ? (
                <div className="mt-6 pt-4 border-t border-[#1A3056]">
                  <div className="text-xs text-slate-400 mb-2">
                    {t('Audio de l’examinateur', 'Examiner audio prompt')}
                  </div>
                  {signedExaminerAudio.loading ? (
                    <p className="text-xs text-slate-300">
                      {t('Génération du lien audio sécurisé...', 'Generating secure audio link...')}
                    </p>
                  ) : signedExaminerAudio.error || examinerAudioError || !signedExaminerAudio.url ? (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-lg border border-[#7F1D1D] bg-[#450A0A]/60 px-3.5 py-2.5 text-xs text-[#FECACA]"
                    >
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>
                        {signedExaminerAudio.error ||
                          t(
                            'Impossible de lire l’audio de l’examinateur.',
                            'Unable to play examiner audio.'
                          )}
                      </span>
                    </div>
                  ) : (
                    <audio
                      controls
                      src={signedExaminerAudio.url}
                      onError={() => setExaminerAudioError(true)}
                      className="w-full"
                    />
                  )}
                </div>
              ) : null}
            </div>

            {/* Candidate Recorder & Conversation Panel */}
            <div className="lg:col-span-6 rounded-xl border border-[#E2E7F0] bg-white p-6 flex flex-col justify-between space-y-5">
              <div>
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs font-mono text-[#64748B]">
                      {t('Microphone du candidat', 'Candidate Microphone')}
                    </div>
                    <h2 className="mt-0.5 font-display text-lg font-semibold text-[#0B162C]">
                      {t('Enregistrement et réécoute', 'Audio Capture & Playback')}
                    </h2>
                  </div>
                  <div className="font-mono tabular-nums text-lg font-semibold text-[#0B162C]">
                    {String(Math.floor(recordingSeconds / 60)).padStart(2, '0')}:
                    {String(recordingSeconds % 60).padStart(2, '0')}
                  </div>
                </div>

                {micError ? (
                  <div
                    role="alert"
                    className="mt-4 flex items-start gap-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#991B1B]"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{micError}</span>
                  </div>
                ) : null}

                {isLocked ? (
                  <div className="mt-4 flex items-center gap-2 rounded-lg border border-[#E2E7F0] bg-[#F8FAFD] px-3 py-2 text-xs text-[#475569]">
                    <Lock className="w-3.5 h-3.5 shrink-0 text-[#64748B]" aria-hidden="true" />
                    <span>
                      {t(
                        'Session soumise : l’enregistrement et l’envoi sont verrouillés.',
                        'Session submitted: recording and uploading are locked.'
                      )}
                    </span>
                  </div>
                ) : null}

                <div className="mt-5 flex flex-wrap items-center gap-3">
                  {!isRecording ? (
                    <button
                      type="button"
                      disabled={isLocked}
                      onClick={startRecording}
                      className="inline-flex items-center gap-2 rounded-lg bg-[#1D56EB] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#1746C4] disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
                    >
                      <Mic className="w-4 h-4" aria-hidden="true" />
                      <span>{t('Démarrer l’enregistrement', 'Start Recording')}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={stopRecording}
                      className="inline-flex items-center gap-2 rounded-lg bg-[#B91C1C] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#991B1B] transition-colors cursor-pointer"
                    >
                      <Square className="w-4 h-4" aria-hidden="true" />
                      <span>{t('Arrêter l’enregistrement', 'Stop Recording')}</span>
                    </button>
                  )}

                  {recordedUrl ? (
                    <button
                      type="button"
                      disabled={isLocked}
                      onClick={clearRecording}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD3E1] px-4 py-2.5 text-sm font-medium text-[#475569] hover:bg-[#F4F6FA] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                      <span>{t('Supprimer / Reprendre', 'Discard / Retake')}</span>
                    </button>
                  ) : null}
                </div>

                {recordedUrl ? (
                  <div className="mt-5 rounded-lg border border-[#E2E7F0] bg-[#F8FAFD] p-4 space-y-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#334155]">
                        {t('Réécoute de votre enregistrement', 'Recording Playback')}
                      </span>
                      {savedPaths[selectedTask] ? (
                        <span className="inline-flex items-center gap-1 text-[#16A34A] font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          {t('Sauvegardé', 'Saved')}
                        </span>
                      ) : null}
                    </div>
                    <audio controls src={recordedUrl} className="w-full" />
                  </div>
                ) : (
                  <div className="mt-5 rounded-lg border border-dashed border-[#CBD3E1] bg-[#F8FAFD] p-6 text-center text-xs text-[#64748B]">
                    {isRecording
                      ? t(
                          'Enregistrement en cours avec votre microphone...',
                          'Recording in progress using your browser microphone...'
                        )
                      : t(
                          'Appuyez sur « Démarrer l’enregistrement » pour capter votre réponse orale et la réécouter avant envoi.',
                          'Press Start Recording to capture your oral response and review playback before saving.'
                        )}
                  </div>
                )}
              </div>

              <div className="space-y-3 pt-4 border-t border-[#EEF2F7]">
                {saveStatus ? (
                  <div
                    role={saveStatus.type === 'err' ? 'alert' : 'status'}
                    className={`flex items-start gap-2 rounded-lg border px-3.5 py-2.5 text-xs ${
                      saveStatus.type === 'ok'
                        ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#166534]'
                        : 'border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]'
                    }`}
                  >
                    {saveStatus.type === 'ok' ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    ) : (
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    )}
                    <span>{saveStatus.text}</span>
                  </div>
                ) : null}

                <button
                  type="button"
                  disabled={!recordedBlob || saving || isLocked}
                  onClick={handleSaveRecording}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-[#CBD3E1] bg-white px-4 py-2.5 text-sm font-medium text-[#0B162C] hover:bg-[#F4F6FA] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  <Upload className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {saving
                      ? t('Envoi sécurisé en cours...', 'Saving securely...')
                      : t('Sauvegarder mon enregistrement', 'Save Recording Privately')}
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* Feedback & Future Criteria-Based Evaluation Slot */}
          <section className="rounded-xl border border-[#E2E7F0] bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <ClipboardCheck className="w-5 h-5 text-[#1D56EB] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <h3 className="font-display text-sm font-semibold text-[#0B162C]">
                    {t('Retour et évaluation', 'Feedback & Evaluation')}
                  </h3>
                  <p className="mt-1 text-xs text-[#475569] leading-relaxed max-w-2xl">
                    {t(
                      'Aucun score ni commentaire fictif n’est affiché. Lorsqu’un examinateur publie un retour ou qu’une évaluation automatisée fondée sur une grille de critères documentée est activée, les résultats réels s’affichent ici.',
                      'No fabricated score or comment is displayed. When an examiner publishes feedback or criteria-based automated evaluation is enabled, real results appear here.'
                    )}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleRequestEvaluation}
                className="rounded-lg border border-[#CBD3E1] bg-white px-3.5 py-2 text-xs font-medium text-[#0B162C] hover:bg-[#F4F6FA] cursor-pointer whitespace-nowrap"
              >
                {t('Demander une évaluation', 'Request Evaluation')}
              </button>
            </div>
            {evalNotice ? (
              <div
                role="status"
                className="mt-3 flex items-start gap-2 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-3.5 py-2.5 text-xs text-[#92400E]"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{evalNotice}</span>
              </div>
            ) : null}
          </section>
        </div>
      )}
    </AppShell>
  );
}
