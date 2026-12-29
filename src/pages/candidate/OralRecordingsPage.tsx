import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Mic, Play } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { EmptyState } from '../../components/shared/EmptyState';
import { ErrorState } from '../../components/shared/ErrorState';
import { StatusText } from '../../components/shared/StatusText';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { listOralRecordings } from '../../services/supabase/database';
import { createSignedMediaUrl, STORAGE_BUCKETS } from '../../services/supabase/storage';
import type { OralRecordingRecord } from '../../types';

export function OralRecordingsPage() {
  const { user, isConfigured } = useAuth();
  const { lang, t } = useLanguage();
  const [recordings, setRecordings] = useState<OralRecordingRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [playbackUrl, setPlaybackUrl] = useState<string | null>(null);
  const [playbackError, setPlaybackError] = useState<string | null>(null);

  const locale = lang === 'fr' ? 'fr-FR' : 'en-CA';

  const loadRecordings = useCallback(async () => {
    if (!isConfigured || !user) return;
    setLoading(true);
    setLoadError(null);
    const res = await listOralRecordings(user.id);
    if (res.error) {
      setRecordings([]);
      setLoadError(res.error);
    } else {
      setRecordings(res.data ?? []);
    }
    setLoading(false);
  }, [isConfigured, user]);

  useEffect(() => {
    if (!isConfigured || !user) return;
    let mounted = true;
    setLoading(true);
    setLoadError(null);
    listOralRecordings(user.id).then((res) => {
      if (!mounted) return;
      if (res.error) {
        setRecordings([]);
        setLoadError(res.error);
      } else {
        setRecordings(res.data ?? []);
      }
      setLoading(false);
    });
    return () => {
      mounted = false;
    };
  }, [isConfigured, user]);

  async function handlePlay(record: OralRecordingRecord) {
    setPlaybackError(null);
    const res = await createSignedMediaUrl(STORAGE_BUCKETS.oralRecordings, record.storagePath);
    if (res.error || !res.data) {
      setPlaybackError(
        res.error ||
          t(
            'Impossible de charger la lecture de cet enregistrement audio.',
            'Unable to load audio playback URL.'
          )
      );
      return;
    }
    setPlaybackUrl(res.data);
  }

  return (
    <AppShell
      variant="candidate"
      breadcrumb={t('Espace candidat / Expression orale', 'Candidate Space / Expression orale')}
      sectionTitle={t('Enregistrements oraux', 'Oral Recordings')}
      action={
        <Link
          to="/modules/eo"
          className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-xs sm:text-sm font-medium text-white hover:bg-[#1D4ED8] whitespace-nowrap"
        >
          <Mic className="w-4 h-4" aria-hidden="true" />
          <span>{t('Nouvel enregistrement', 'New Recording')}</span>
        </Link>
      }
    >
      {playbackError ? (
        <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-xs text-[#991B1B]">
          {playbackError}
        </div>
      ) : null}

      {playbackUrl ? (
        <div className="rounded-xl border border-[#E2E7F0] bg-white p-4">
          <div className="mb-2 text-xs font-medium text-[#475569]">
            {t('Lecture de l’enregistrement sélectionné', 'Selected Recording Playback')}
          </div>
          <audio controls src={playbackUrl} className="w-full" />
        </div>
      ) : null}

      {loading ? (
        <div className="h-40 animate-pulse rounded-xl bg-[#E8ECF3]" />
      ) : loadError ? (
        <ErrorState
          title={t(
            'Impossible de charger vos enregistrements oraux',
            'Unable to load your oral recordings'
          )}
          message={loadError}
          onRetry={loadRecordings}
          retrying={loading}
        />
      ) : recordings.length === 0 ? (
        <EmptyState
          icon={Mic}
          title={t('Aucun enregistrement oral sauvegardé', 'No oral recordings saved yet')}
          description={t(
            'Les productions audio enregistrées dans le simulateur d’expression orale apparaîtront ici une fois sauvegardées dans votre espace privé.',
            'Recordings captured inside the Expression Orale simulator will appear here once saved privately.'
          )}
          action={
            <Link
              to="/modules/eo"
              className="inline-flex items-center gap-2 rounded-lg border border-[#CBD3E1] bg-white px-4 py-2 text-sm font-medium text-[#0B162C] hover:bg-[#F4F6FA]"
            >
              {t('Ouvrir l’expression orale', 'Open Expression Orale')}
            </Link>
          }
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-[#E2E7F0] bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E2E7F0] bg-[#F8FAFD] text-xs font-medium text-[#475569]">
              <tr>
                <th className="px-5 py-3">{t('Sujet', 'Exercise')}</th>
                <th className="px-5 py-3">{t('Tâche', 'Task')}</th>
                <th className="px-5 py-3 text-right">{t('Durée', 'Duration')}</th>
                <th className="px-5 py-3">{t('Date', 'Date')}</th>
                <th className="px-5 py-3">{t('Statut', 'Status')}</th>
                <th className="px-5 py-3 text-right">{t('Action', 'Action')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF2F7]">
              {recordings.map((rec) => (
                <tr key={rec.id}>
                  <td className="px-5 py-3 font-medium text-[#0B162C]">{rec.exerciseTitle}</td>
                  <td className="px-5 py-3 font-mono text-xs text-[#475569]">
                    {rec.taskNumber
                      ? t(`Tâche ${rec.taskNumber}`, `Task ${rec.taskNumber}`)
                      : '—'}
                  </td>
                  <td className="px-5 py-3 text-right font-mono tabular-nums text-[#475569]">
                    {Math.floor(rec.durationSeconds / 60)}:
                    {String(rec.durationSeconds % 60).padStart(2, '0')}
                  </td>
                  <td className="px-5 py-3 font-mono text-xs text-[#475569]">
                    {new Date(rec.createdAt).toLocaleDateString(locale)}
                  </td>
                  <td className="px-5 py-3">
                    <StatusText
                      tone={rec.feedbackStatus === 'reviewed' ? 'success' : 'info'}
                      label={
                        rec.feedbackStatus === 'reviewed'
                          ? t('Corrigé', 'Reviewed')
                          : t('En attente', 'Pending')
                      }
                    />
                  </td>
                  <td className="px-5 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => handlePlay(rec)}
                      className="inline-flex items-center gap-1.5 rounded-md border border-[#CBD3E1] px-2.5 py-1 text-xs font-medium text-[#0B162C] hover:bg-[#F4F6FA] cursor-pointer"
                    >
                      <Play className="w-3 h-3" aria-hidden="true" />
                      <span>{t('Écouter', 'Play')}</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AppShell>
  );
}
