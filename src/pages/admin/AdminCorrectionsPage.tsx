import { useEffect, useState, type FormEvent } from 'react';
import { CheckSquare, AlertCircle, CheckCircle2, Trash2, Pencil } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { EmptyState } from '../../components/shared/EmptyState';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import {
  deleteCorrectionRecord,
  listCorrections,
  listExercises,
  saveCorrectionRecord,
} from '../../services/supabase/database';
import type { Correction, Exercise } from '../../types';

export function AdminCorrectionsPage() {
  const { isConfigured, isAdmin } = useAuth();
  const { lang, t } = useLanguage();
  const [corrections, setCorrections] = useState<Correction[]>([]);
  const [exercises, setExercises] = useState<Exercise[]>([]);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [exerciseId, setExerciseId] = useState('');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [modelResponse, setModelResponse] = useState('');
  const [answerKeyText, setAnswerKeyText] = useState('');
  const [mediaPath, setMediaPath] = useState('');

  const [busy, setBusy] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: 'ok' | 'warn'; text: string } | null>(null);

  const locale = lang === 'fr' ? 'fr-FR' : 'en-CA';

  async function refresh() {
    if (!isConfigured || !isAdmin) return;
    const [cRes, eRes] = await Promise.all([listCorrections(), listExercises(undefined, false)]);
    if (cRes.data) setCorrections(cRes.data);
    if (eRes.data) setExercises(eRes.data);
    const loadError = cRes.error || eRes.error;
    if (loadError) {
      setNotice({ tone: 'warn', text: loadError });
    }
  }

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isConfigured, isAdmin]);

  function resetForm() {
    setEditingId(null);
    setExerciseId('');
    setTitle('');
    setBody('');
    setModelResponse('');
    setAnswerKeyText('');
    setMediaPath('');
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

    let parsedAnswerKey: Record<string, string> | null = null;
    if (answerKeyText.trim()) {
      try {
        const parsed = JSON.parse(answerKeyText);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          parsedAnswerKey = parsed as Record<string, string>;
        } else {
          setNotice({
            tone: 'warn',
            text: t(
              'La clé de correction doit être un objet JSON valide (ex. {"1":"A","2":"C"}).',
              'Answer key must be a valid JSON object (e.g. {"1":"A","2":"C"}).'
            ),
          });
          return;
        }
      } catch {
        setNotice({
          tone: 'warn',
          text: t(
            'JSON invalide dans la clé de correction.',
            'Invalid JSON in answer key field.'
          ),
        });
        return;
      }
    }

    setBusy(true);
    const res = await saveCorrectionRecord({
      id: editingId ?? undefined,
      exerciseId,
      title,
      body,
      modelResponse: modelResponse || null,
      answerKey: parsedAnswerKey,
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
    resetForm();
    await refresh();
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
    await refresh();
  }

  return (
    <AppShell
      variant="admin"
      breadcrumb={t('Console d’administration / Contenus', 'Administration Console / Curriculum')}
      sectionTitle={t('Corrections', 'Corrections')}
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="lg:col-span-5 rounded-xl border border-[#E2E7F0] bg-white p-6">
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
                {t('Annuler', 'Cancel')}
              </button>
            ) : null}
          </div>

          <form onSubmit={handleSave} className="mt-4 space-y-3.5">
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

            <div>
              <label htmlFor="corr-body" className="block text-xs font-medium text-[#334155]">
                {t('Explications pédagogiques', 'Correction content / explanations')}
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
              <label htmlFor="corr-model" className="block text-xs font-medium text-[#334155]">
                {t('Réponse modèle (EO / EE)', 'Model response (EO / EE)')}
              </label>
              <textarea
                id="corr-model"
                rows={3}
                value={modelResponse}
                onChange={(e) => setModelResponse(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#CBD3E1] px-3 py-2 text-xs text-[#0B162C]"
              />
            </div>

            <div>
              <label htmlFor="corr-key" className="block text-xs font-medium text-[#334155]">
                {t('Clé de réponses JSON (CO / CE, optionnel)', 'JSON Answer key (CO / CE, optional)')}
              </label>
              <textarea
                id="corr-key"
                rows={2}
                value={answerKeyText}
                onChange={(e) => setAnswerKeyText(e.target.value)}
                placeholder='{"1": "A", "2": "C"}'
                className="mt-1 w-full rounded-lg border border-[#CBD3E1] px-3 py-2 font-mono text-xs text-[#0B162C]"
              />
            </div>

            <div>
              <label htmlFor="corr-media" className="block text-xs font-medium text-[#334155]">
                {t('Chemin média (bucket correction-media)', 'Media path (correction-media bucket)')}
              </label>
              <input
                id="corr-media"
                type="text"
                value={mediaPath}
                onChange={(e) => setMediaPath(e.target.value)}
                placeholder={t('Optionnel : chemin privé du fichier PDF/audio', 'Optional private PDF/audio path')}
                className="mt-1 w-full rounded-lg border border-[#CBD3E1] px-3 py-2 text-xs text-[#0B162C]"
              />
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
        </section>

        <section className="lg:col-span-7">
          {corrections.length === 0 ? (
            <EmptyState
              icon={CheckSquare}
              title={t('Aucune correction publiée', 'No corrections published yet')}
              description={t(
                'Les corrections rédigées par les administrateurs et liées aux exercices s’afficheront ici dès la connexion établie.',
                'Official corrections authored by administrators and linked to exercises will appear here once connected.'
              )}
            />
          ) : (
            <div className="overflow-x-auto rounded-xl border border-[#E2E7F0] bg-white">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#E2E7F0] bg-[#F8FAFD] text-xs font-medium text-[#475569]">
                  <tr>
                    <th className="px-4 py-3">{t('Titre', 'Title')}</th>
                    <th className="px-4 py-3">{t('Référence exercice', 'Exercise ID')}</th>
                    <th className="px-4 py-3">{t('Mise à jour', 'Updated')}</th>
                    <th className="px-4 py-3 text-right">{t('Actions', 'Actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF2F7]">
                  {corrections.map((c) => (
                    <tr key={c.id}>
                      <td className="px-4 py-3 font-medium text-[#0B162C]">{c.title}</td>
                      <td className="px-4 py-3 font-mono text-xs text-[#475569]">
                        {c.exerciseId.slice(0, 8)}...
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
                                setModelResponse(c.modelResponse ?? '');
                                setAnswerKeyText(
                                  c.answerKey ? JSON.stringify(c.answerKey, null, 2) : ''
                                );
                                setMediaPath(c.mediaPath ?? '');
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
