import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  CheckSquare,
  AlertCircle,
  CheckCircle2,
  Trash2,
  Pencil,
  Paperclip,
  Plus,
} from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { EmptyState } from '../../components/shared/EmptyState';
import { ErrorState } from '../../components/shared/ErrorState';
import { StatusText } from '../../components/shared/StatusText';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import {
  deleteCorrectionItem,
  deleteCorrectionRecord,
  listCorrectionItems,
  listCorrections,
  listExercises,
  saveCorrectionItem,
  saveCorrectionRecord,
} from '../../services/supabase/database';
import type { ContentStatus, Correction, CorrectionItemRecord, Exercise } from '../../types';

export function AdminCorrectionsPage() {
  const { isConfigured, isAdmin } = useAuth();
  const { lang, t } = useLanguage();
  const [corrections, setCorrections] = useState<Correction[]>([]);
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [exerciseId, setExerciseId] = useState('');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [correctionType, setCorrectionType] = useState('model_response');
  const [status, setStatus] = useState<ContentStatus>('draft');
  const [mediaPath, setMediaPath] = useState('');

  // Question-level correction_items state
  const [items, setItems] = useState<CorrectionItemRecord[]>([]);
  const [itemQuestionId, setItemQuestionId] = useState('');
  const [itemCorrectAnswer, setItemCorrectAnswer] = useState('');
  const [itemExplanation, setItemExplanation] = useState('');
  const [itemPoints, setItemPoints] = useState('1');

  const [busy, setBusy] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: 'ok' | 'warn'; text: string } | null>(null);

  const locale = lang === 'fr' ? 'fr-FR' : 'en-CA';

  const refresh = useCallback(async () => {
    if (!isConfigured || !isAdmin) return;
    setLoading(true);
    setLoadError(null);
    const [cRes, eRes] = await Promise.all([listCorrections(), listExercises(undefined, false)]);
    if (cRes.data) setCorrections(cRes.data);
    if (eRes.data) setExercises(eRes.data);
    const err = cRes.error || eRes.error;
    if (err) setLoadError(err);
    setLoading(false);
  }, [isConfigured, isAdmin]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  async function loadItems(correctionId: string) {
    const res = await listCorrectionItems(correctionId);
    if (res.error) {
      setNotice({ tone: 'warn', text: res.error });
      setItems([]);
      return;
    }
    setItems(res.data ?? []);
  }

  function resetForm() {
    setEditingId(null);
    setExerciseId('');
    setTitle('');
    setBody('');
    setCorrectionType('model_response');
    setStatus('draft');
    setMediaPath('');
    setItems([]);
    setItemQuestionId('');
    setItemCorrectAnswer('');
    setItemExplanation('');
    setItemPoints('1');
  }

  async function handleSave(e: FormEvent) {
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
    const res = await saveCorrectionRecord({
      id: editingId ?? undefined,
      exerciseId,
      title,
      body,
      correctionType,
      status,
      mediaPath: mediaPath || null,
    });
    setBusy(false);

    if (res.error) {
      setNotice({ tone: 'warn', text: res.error });
      return;
    }

    setNotice({
      tone: 'ok',
      text: editingId
        ? t('Correction mise à jour dans Supabase.', 'Correction updated in Supabase.')
        : t('Correction enregistrée dans Supabase.', 'Correction saved in Supabase.'),
    });
    setMediaPath('');
    if (!editingId && res.data?.id) {
      setEditingId(res.data.id);
      await loadItems(res.data.id);
    }
    await refresh();
  }

  async function handleAddItem(e: FormEvent) {
    e.preventDefault();
    if (!editingId || !exerciseId || !itemQuestionId) return;
    setBusy(true);
    setNotice(null);
    const res = await saveCorrectionItem({
      correctionId: editingId,
      exerciseId,
      questionId: itemQuestionId,
      correctAnswer: itemCorrectAnswer || null,
      explanation: itemExplanation || null,
      points: itemPoints.trim() ? Number(itemPoints) : null,
      displayOrder: items.length + 1,
    });
    setBusy(false);
    if (res.error) {
      setNotice({ tone: 'warn', text: res.error });
      return;
    }
    setItemQuestionId('');
    setItemCorrectAnswer('');
    setItemExplanation('');
    setNotice({
      tone: 'ok',
      text: t('Élément de correction associé à la question.', 'Correction item attached to question.'),
    });
    await loadItems(editingId);
  }

  async function handleDeleteItem(itemId: string) {
    if (!editingId) return;
    setBusy(true);
    const res = await deleteCorrectionItem(itemId);
    setBusy(false);
    if (res.error) {
      setNotice({ tone: 'warn', text: res.error });
      return;
    }
    await loadItems(editingId);
  }

  async function handleDelete(id: string) {
    setBusy(true);
    const res = await deleteCorrectionRecord(id);
    setBusy(false);
    setConfirmDeleteId(null);
    if (res.error) {
      setNotice({ tone: 'warn', text: res.error });
      return;
    }
    setNotice({ tone: 'ok', text: t('Correction supprimée.', 'Correction deleted.') });
    if (editingId === id) resetForm();
    await refresh();
  }

  function formatStatus(value?: ContentStatus): string {
    if (value === 'published') return t('Publiée', 'Published');
    if (value === 'unpublished') return t('Dépubliée', 'Unpublished');
    if (value === 'archived') return t('Archivée', 'Archived');
    return t('Brouillon', 'Draft');
  }

  const exerciseById = new Map(exercises.map((ex) => [ex.id, ex]));
  const selectedExercise = exerciseId ? exerciseById.get(exerciseId) : undefined;
  const activeCorrection = editingId ? corrections.find((c) => c.id === editingId) : undefined;

  return (
    <AppShell
      variant="admin"
      breadcrumb={t('Console d’administration / Contenus', 'Administration Console / Curriculum')}
      sectionTitle={t('Corrections', 'Corrections')}
    >
      <div className="rounded-lg border border-[#E2E7F0] bg-[#F8FAFD] px-4 py-2.5 text-xs text-[#475569]">
        {t(
          'Confidentialité : les corrections et bonnes réponses restent strictement protégées côté serveur et ne sont jamais exposées aux candidats avant autorisation serveur.',
          'Confidentiality: corrections and answer keys remain strictly protected server-side and are never exposed to candidates before server authorization.'
        )}
      </div>

      {loadError ? (
        <ErrorState
          title={t('Impossible de charger les corrections', 'Unable to load corrections')}
          message={loadError}
          onRetry={refresh}
          retrying={loading}
        />
      ) : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="lg:col-span-5 rounded-xl border border-[#E2E7F0] bg-white p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-[#0B162C]">
              {editingId
                ? t('Modifier la correction', 'Edit correction')
                : t('Créer et associer une correction', 'Create & associate correction')}
            </h2>
            {editingId ? (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs text-[#64748B] hover:text-[#0B162C] cursor-pointer"
              >
                {t('Nouvelle', 'New')}
              </button>
            ) : null}
          </div>

          <form onSubmit={handleSave} className="space-y-3.5">
            <div>
              <label htmlFor="corr-ex" className="block text-xs font-medium text-[#334155]">
                {t('Exercice correspondant', 'Corresponding exercise')}
              </label>
              <select
                id="corr-ex"
                required
                value={exerciseId}
                onChange={(e) => setExerciseId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#CBD3E1] bg-white px-3 py-2 text-sm text-[#0B162C]"
              >
                <option value="">{t('Sélectionner un exercice...', 'Select exercise...')}</option>
                {exercises.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    [{ex.moduleCode}] {ex.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="corr-title" className="block text-xs font-medium text-[#334155]">
                {t('Titre de la correction', 'Correction title')}
              </label>
              <input
                id="corr-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={t('Titre de référence', 'Reference correction title')}
                className="mt-1 w-full rounded-lg border border-[#CBD3E1] px-3 py-2 text-sm text-[#0B162C]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="corr-type" className="block text-xs font-medium text-[#334155]">
                  {t('Type', 'Type')}
                </label>
                <select
                  id="corr-type"
                  value={correctionType}
                  onChange={(e) => setCorrectionType(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#CBD3E1] bg-white px-3 py-2 text-xs text-[#0B162C]"
                >
                  <option value="model_response">{t('Réponse modèle', 'Model response')}</option>
                  <option value="answer_key">{t('Clé de réponses', 'Answer key')}</option>
                  <option value="explanation">{t('Explication', 'Explanation')}</option>
                </select>
              </div>
              <div>
                <label htmlFor="corr-status" className="block text-xs font-medium text-[#334155]">
                  {t('Statut', 'Status')}
                </label>
                <select
                  id="corr-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as ContentStatus)}
                  className="mt-1 w-full rounded-lg border border-[#CBD3E1] bg-white px-3 py-2 text-xs text-[#0B162C]"
                >
                  <option value="draft">{t('Brouillon', 'Draft')}</option>
                  <option value="published">{t('Publiée', 'Published')}</option>
                  <option value="unpublished">{t('Dépubliée', 'Unpublished')}</option>
                  <option value="archived">{t('Archivée', 'Archived')}</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="corr-body" className="block text-xs font-medium text-[#334155]">
                {t('Explication générale / réponse modèle', 'General explanation / model response')}
              </label>
              <textarea
                id="corr-body"
                rows={4}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder={t(
                  'Saisissez la correction rédigée par l’équipe pédagogique...',
                  'Enter administrator-authored correction...'
                )}
                className="mt-1 w-full rounded-lg border border-[#CBD3E1] px-3 py-2 text-sm text-[#0B162C]"
              />
            </div>

            <div>
              <label htmlFor="corr-media" className="block text-xs font-medium text-[#334155]">
                {t(
                  'Ajouter un fichier complémentaire (bucket correction-media)',
                  'Attach supplemental file (correction-media bucket)'
                )}
              </label>
              <input
                id="corr-media"
                type="text"
                value={mediaPath}
                onChange={(e) => setMediaPath(e.target.value)}
                placeholder={t('Chemin privé du fichier PDF/audio', 'Private PDF/audio storage path')}
                className="mt-1 w-full rounded-lg border border-[#CBD3E1] px-3 py-2 text-xs text-[#0B162C]"
              />
              {activeCorrection?.mediaFiles && activeCorrection.mediaFiles.length > 0 ? (
                <ul className="mt-2 space-y-1 text-[11px] text-[#475569]">
                  {activeCorrection.mediaFiles.map((mf) => (
                    <li key={mf.id} className="flex items-center gap-1.5 font-mono truncate">
                      <Paperclip className="w-3 h-3 shrink-0" aria-hidden="true" />
                      <span className="truncate">{mf.fileName}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>

            {notice ? (
              <div
                role="status"
                className={`flex items-start gap-2 rounded-lg border px-3 py-2.5 text-xs ${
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

            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-lg bg-[#1D56EB] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#1746C4] disabled:opacity-50 cursor-pointer"
            >
              {editingId
                ? t('Mettre à jour la correction', 'Update Correction')
                : t('Enregistrer la correction', 'Save Correction')}
            </button>
          </form>

          {/* Question-level correction_items */}
          {editingId && selectedExercise && selectedExercise.questions.length > 0 ? (
            <div className="border-t border-[#EEF2F7] pt-4 space-y-3">
              <h3 className="text-xs font-semibold text-[#0B162C]">
                {t(
                  'Corrigés par question (correction_items)',
                  'Per-question corrections (correction_items)'
                )}
              </h3>
              {items.length > 0 ? (
                <ul className="space-y-2">
                  {items.map((it) => {
                    const q = selectedExercise.questions.find((x) => x.id === it.questionId);
                    return (
                      <li
                        key={it.id}
                        className="rounded-lg border border-[#E2E7F0] bg-[#F8FAFD] px-3 py-2 text-xs flex items-start justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="font-medium text-[#0B162C] truncate">
                            {q ? `Q${q.sortOrder} · ${q.prompt}` : it.questionId.slice(0, 8)}
                          </div>
                          <div className="text-[#475569]">
                            {it.correctAnswer ? `${t('Réponse :', 'Answer:')} ${it.correctAnswer}` : ''}
                            {it.points !== null ? ` · ${it.points} pt` : ''}
                          </div>
                          {it.explanation ? (
                            <p className="mt-0.5 text-[11px] text-[#64748B]">{it.explanation}</p>
                          ) : null}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteItem(it.id)}
                          aria-label={t('Supprimer', 'Delete')}
                          className="text-[#64748B] hover:text-[#B91C1C] cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              ) : null}

              <form onSubmit={handleAddItem} className="space-y-2">
                <select
                  required
                  value={itemQuestionId}
                  onChange={(e) => setItemQuestionId(e.target.value)}
                  className="w-full rounded-lg border border-[#CBD3E1] bg-white px-2.5 py-1.5 text-xs text-[#0B162C]"
                >
                  <option value="">{t('Choisir une question...', 'Select question...')}</option>
                  {selectedExercise.questions.map((q) => (
                    <option key={q.id} value={q.id}>
                      Q{q.sortOrder} — {q.prompt.slice(0, 50)}
                    </option>
                  ))}
                </select>
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={itemCorrectAnswer}
                    onChange={(e) => setItemCorrectAnswer(e.target.value)}
                    placeholder={t('Bonne réponse', 'Correct answer')}
                    className="col-span-2 rounded-lg border border-[#CBD3E1] px-2.5 py-1.5 text-xs text-[#0B162C]"
                  />
                  <input
                    type="number"
                    min={0}
                    step="0.5"
                    value={itemPoints}
                    onChange={(e) => setItemPoints(e.target.value)}
                    placeholder={t('Points', 'Points')}
                    className="rounded-lg border border-[#CBD3E1] px-2.5 py-1.5 text-xs text-[#0B162C]"
                  />
                </div>
                <textarea
                  rows={2}
                  value={itemExplanation}
                  onChange={(e) => setItemExplanation(e.target.value)}
                  placeholder={t('Explication détaillée...', 'Detailed explanation...')}
                  className="w-full rounded-lg border border-[#CBD3E1] px-2.5 py-1.5 text-xs text-[#0B162C]"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD3E1] bg-white px-3 py-1.5 text-xs font-medium text-[#0B162C] hover:bg-[#F4F6FA] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t('Ajouter l’élément', 'Add item')}</span>
                </button>
              </form>
            </div>
          ) : null}
        </section>

        <section className="lg:col-span-7">
          {loading ? (
            <div className="h-44 animate-pulse rounded-xl bg-[#E8ECF3]" />
          ) : corrections.length === 0 ? (
            <EmptyState
              icon={CheckSquare}
              title={t('Aucune correction enregistrée', 'No corrections stored yet')}
              description={t(
                'Les corrections rédigées par les administrateurs et liées aux exercices s’afficheront ici.',
                'Official corrections authored by administrators and linked to exercises will appear here.'
              )}
            />
          ) : (
            <div className="overflow-x-auto rounded-xl border border-[#E2E7F0] bg-white">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#E2E7F0] bg-[#F8FAFD] text-xs font-medium text-[#475569]">
                  <tr>
                    <th className="px-4 py-3">{t('Titre', 'Title')}</th>
                    <th className="px-4 py-3">{t('Exercice', 'Exercise')}</th>
                    <th className="px-4 py-3">{t('Statut', 'Status')}</th>
                    <th className="px-4 py-3">{t('Mise à jour', 'Updated')}</th>
                    <th className="px-4 py-3 text-right">{t('Actions', 'Actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF2F7]">
                  {corrections.map((c) => {
                    const ex = exerciseById.get(c.exerciseId);
                    return (
                      <tr key={c.id}>
                        <td className="px-4 py-3 font-medium text-[#0B162C]">
                          <div>{c.title}</div>
                          {c.mediaFiles && c.mediaFiles.length > 0 ? (
                            <div className="text-[11px] font-mono text-[#64748B]">
                              {c.mediaFiles.length} {t('fichier(s)', 'file(s)')}
                            </div>
                          ) : null}
                        </td>
                        <td className="px-4 py-3 text-xs text-[#475569]">
                          {ex ? `[${ex.moduleCode}] ${ex.title}` : `${c.exerciseId.slice(0, 8)}...`}
                        </td>
                        <td className="px-4 py-3">
                          <StatusText
                            tone={
                              c.status === 'published'
                                ? 'success'
                                : c.status === 'archived'
                                  ? 'neutral'
                                  : 'warning'
                            }
                            label={formatStatus(c.status)}
                          />
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-[#64748B]">
                          {c.updatedAt ? new Date(c.updatedAt).toLocaleDateString(locale) : '—'}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {confirmDeleteId === c.id ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleDelete(c.id)}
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
                                  setEditingId(c.id);
                                  setExerciseId(c.exerciseId);
                                  setTitle(c.title);
                                  setBody(c.body);
                                  setCorrectionType(c.correctionType || 'model_response');
                                  setStatus(c.status || 'draft');
                                  setMediaPath('');
                                  loadItems(c.id);
                                }}
                                className="text-[#475569] hover:text-[#1D56EB] cursor-pointer"
                              >
                                <Pencil className="w-4 h-4" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                aria-label={t('Supprimer', 'Delete')}
                                onClick={() => setConfirmDeleteId(c.id)}
                                className="text-[#475569] hover:text-[#B91C1C] cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" aria-hidden="true" />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
