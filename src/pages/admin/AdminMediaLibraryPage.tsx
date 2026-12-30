import { useCallback, useEffect, useState, type ChangeEvent } from 'react';
import {
  FileUp,
  FolderLock,
  FileText,
  Mic,
  CheckSquare,
  Upload,
  AlertCircle,
  CheckCircle2,
  Play,
  Download,
  RefreshCw,
} from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { EmptyState } from '../../components/shared/EmptyState';
import { ErrorState } from '../../components/shared/ErrorState';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import {
  createSignedMediaUrl,
  listPrivateBucketFiles,
  PRIVATE_STORAGE_BUCKETS,
  uploadPrivateAsset,
} from '../../services/supabase/storage';
import type { StorageBucketName } from '../../types';

export function AdminMediaLibraryPage() {
  const { isConfigured, isAdmin } = useAuth();
  const { lang, t } = useLanguage();
  const [activeBucket, setActiveBucket] = useState<StorageBucketName>(
    PRIVATE_STORAGE_BUCKETS.exerciseMedia
  );
  const [folder, setFolder] = useState('general');
  const [files, setFiles] = useState<
    Array<{ name: string; path: string; sizeBytes: number; createdAt: string }>
  >([]);
  const [loading, setLoading] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [signedPreview, setSignedPreview] = useState<{ path: string; url: string } | null>(null);

  const locale = lang === 'fr' ? 'fr-FR' : 'en-CA';

  const bucketOptions: Array<{
    bucket: StorageBucketName;
    label: string;
    description: string;
    accept: string;
    icon: typeof FileText;
  }> = [
    {
      bucket: PRIVATE_STORAGE_BUCKETS.exerciseMedia,
      label: 'exercise-media',
      description: t(
        'PDF, images, audio et vidéos pour les exercices CO, CE, EO et EE.',
        'PDFs, images, audio, and videos for CO, CE, EO, and EE exercises.'
      ),
      accept: 'application/pdf,image/*,audio/*,video/*',
      icon: FileText,
    },
    {
      bucket: PRIVATE_STORAGE_BUCKETS.correctionMedia,
      label: 'correction-media',
      description: t(
        'Corrigés PDF, transcriptions, images et explications audio privés.',
        'Private correction PDFs, transcripts, images, and audio explanations.'
      ),
      accept: 'application/pdf,image/*,audio/*,video/*',
      icon: CheckSquare,
    },
    {
      bucket: PRIVATE_STORAGE_BUCKETS.oralRecordings,
      label: 'oral-recordings',
      description: t(
        'Enregistrements oraux des candidats isolés par compte et par session.',
        'Candidate oral examination audio captures scoped by user and session.'
      ),
      accept: 'audio/*',
      icon: Mic,
    },
    {
      bucket: PRIVATE_STORAGE_BUCKETS.studentUploads,
      label: 'student-uploads',
      description: t(
        'Documents privés complémentaires déposés par les candidats.',
        'Additional private documents uploaded by candidates.'
      ),
      accept: 'application/pdf,image/*,audio/*,video/*',
      icon: Upload,
    },
  ];

  const selectedMeta = bucketOptions.find((b) => b.bucket === activeBucket)!;

  const loadFiles = useCallback(async () => {
    if (!isConfigured || !isAdmin) return;
    setLoading(true);
    setListError(null);
    const res = await listPrivateBucketFiles(activeBucket, folder.trim());
    if (res.error) {
      setFiles([]);
      setListError(res.error);
    } else {
      setFiles(res.data ?? []);
    }
    setLoading(false);
  }, [isConfigured, isAdmin, activeBucket, folder]);

  useEffect(() => {
    loadFiles();
  }, [loadFiles]);

  async function handleFileSelect(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setFeedback(null);
    setUploading(true);

    const result = await uploadPrivateAsset({
      bucket: activeBucket,
      file,
      folder,
    });
    setUploading(false);
    event.target.value = '';

    if (result.error) {
      setFeedback({ type: 'err', text: result.error });
      return;
    }

    setFeedback({
      type: 'ok',
      text: t(
        `Fichier ${file.name} importé dans l’espace privé ${result.data?.bucket} (${result.data?.path}).`,
        `Uploaded ${file.name} to private bucket ${result.data?.bucket} at ${result.data?.path}.`
      ),
    });

    await loadFiles();
  }

  async function handleGenerateSignedPreview(objectPath: string) {
    setFeedback(null);
    const res = await createSignedMediaUrl(activeBucket, objectPath, 600);
    if (res.error || !res.data) {
      setFeedback({
        type: 'err',
        text: res.error || t('Impossible de générer le lien temporaire.', 'Could not generate signed URL.'),
      });
      return;
    }
    setSignedPreview({ path: objectPath, url: res.data });
  }

  return (
    <AppShell
      variant="admin"
      breadcrumb={t('Console d’administration / Stockage privé', 'Administration Console / Private Storage')}
      sectionTitle={t('Médiathèque privée', 'Media Library')}
      action={
        <button
          type="button"
          onClick={loadFiles}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD3E1] bg-white px-3 py-1.5 text-xs font-medium text-[#0B162C] hover:bg-[#F4F6FA] disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>{t('Actualiser', 'Refresh')}</span>
        </button>
      }
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {bucketOptions.map((item) => {
          const Icon = item.icon;
          const active = activeBucket === item.bucket;
          return (
            <button
              key={item.bucket}
              type="button"
              onClick={() => {
                setActiveBucket(item.bucket);
                setFeedback(null);
                setSignedPreview(null);
              }}
              className={`rounded-xl border p-4 text-left transition-colors cursor-pointer ${
                active
                  ? 'border-[#2563EB] bg-[#EFF6FF]'
                  : 'border-[#E2E7F0] bg-white hover:bg-[#F8FAFD]'
              }`}
            >
              <div className="flex items-center justify-between">
                <Icon
                  className={`w-5 h-5 ${active ? 'text-[#2563EB]' : 'text-[#475569]'}`}
                  aria-hidden="true"
                />
                <FolderLock className="w-3.5 h-3.5 text-[#64748B]" aria-hidden="true" />
              </div>
              <div className="mt-3 font-mono text-xs font-semibold text-[#0B162C]">
                {item.label}
              </div>
              <div className="mt-1 text-[11px] text-[#475569] leading-relaxed">
                {item.description}
              </div>
            </button>
          );
        })}
      </div>

      <section className="rounded-xl border border-[#E2E7F0] bg-white p-6 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-display text-base font-semibold text-[#0B162C]">
              {t('Importer dans l’espace privé : ', 'Upload to private bucket: ')}
              <span className="font-mono text-[#2563EB]">{selectedMeta.label}</span>
            </h2>
            <p className="mt-1 text-xs text-[#64748B]">
              {t(
                'Les quatre buckets restent strictement privés. Les aperçus et téléchargements utilisent des URL signées temporaires (10 min). Aucune suppression n’est exposée ici.',
                'All four buckets remain strictly private. Previews and downloads use temporary signed URLs (10 min). No destructive delete is exposed here.'
              )}
            </p>
          </div>

          <div className="w-full sm:w-56">
            <label htmlFor="storage-folder" className="block text-xs font-medium text-[#334155]">
              {t('Dossier cible', 'Bucket folder')}
            </label>
            <input
              id="storage-folder"
              type="text"
              value={folder}
              onChange={(e) => setFolder(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#CBD3E1] px-3 py-1.5 font-mono text-xs text-[#0B162C]"
            />
          </div>
        </div>

        <label className="flex flex-col items-center justify-center rounded-lg border border-dashed border-[#CBD3E1] bg-[#F8FAFD] px-6 py-8 text-center cursor-pointer hover:border-[#2563EB] transition-colors">
          <FileUp className="w-6 h-6 text-[#2563EB] mb-2" aria-hidden="true" />
          <span className="text-sm font-medium text-[#0B162C]">
            {uploading
              ? t('Importation en cours...', 'Uploading to storage...')
              : t(
                  `Sélectionner un fichier pour ${selectedMeta.label}`,
                  `Select file for ${selectedMeta.label}`
                )}
          </span>
          <span className="mt-1 text-xs text-[#64748B]">
            {t('Formats acceptés : ', 'Accepted types: ')}
            {selectedMeta.accept}
          </span>
          <input
            type="file"
            accept={selectedMeta.accept}
            onChange={handleFileSelect}
            disabled={uploading}
            className="sr-only"
          />
        </label>

        {feedback ? (
          <div
            role={feedback.type === 'err' ? 'alert' : 'status'}
            className={`flex items-start gap-2 rounded-lg border px-3.5 py-2.5 text-xs ${
              feedback.type === 'ok'
                ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#166534]'
                : 'border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]'
            }`}
          >
            {feedback.type === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            )}
            <span>{feedback.text}</span>
          </div>
        ) : null}

        {signedPreview ? (
          <div className="rounded-lg border border-[#CBD3E1] bg-[#F8FAFD] p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="font-mono text-xs text-[#334155] truncate">
              {t('Lien temporaire (10 min) : ', 'Temporary signed URL (10 min): ')}
              {signedPreview.path}
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <a
                href={signedPreview.url}
                target="_blank"
                rel="noreferrer"
                className="text-xs font-medium text-[#2563EB] hover:underline"
              >
                {t('Aperçu sécurisé', 'Open preview')}
              </a>
              <a
                href={signedPreview.url}
                download
                className="inline-flex items-center gap-1 rounded-md border border-[#CBD3E1] bg-white px-2.5 py-1 text-xs font-medium text-[#0B162C] hover:bg-[#F4F6FA]"
              >
                <Download className="w-3 h-3" aria-hidden="true" />
                <span>{t('Télécharger', 'Download')}</span>
              </a>
            </div>
          </div>
        ) : null}
      </section>

      {loading ? (
        <div className="h-40 animate-pulse rounded-xl bg-[#E8ECF3]" />
      ) : listError ? (
        <ErrorState
          title={t(
            `Impossible de lister les fichiers de ${selectedMeta.label}`,
            `Unable to list files in ${selectedMeta.label}`
          )}
          message={listError}
          onRetry={loadFiles}
          retrying={loading}
        />
      ) : files.length === 0 ? (
        <EmptyState
          icon={FileUp}
          title={t(
            `Aucun fichier dans ${selectedMeta.label}`,
            `No objects listed in ${selectedMeta.label}`
          )}
          description={t(
            'Les fichiers déposés dans cet espace de stockage privé s’afficheront ici pour les administrateurs autorisés.',
            'Uploaded files inside the private storage bucket will appear here for authorized administrators.'
          )}
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-[#E2E7F0] bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E2E7F0] bg-[#F8FAFD] text-xs font-medium text-[#475569]">
              <tr>
                <th className="px-5 py-3">{t('Nom du fichier', 'File Name')}</th>
                <th className="px-5 py-3 text-right">{t('Taille', 'Size')}</th>
                <th className="px-5 py-3">{t('Créé le', 'Created')}</th>
                <th className="px-5 py-3 text-right">{t('Accès', 'Access')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF2F7]">
              {files.map((item) => (
                <tr key={item.path}>
                  <td className="px-5 py-3 font-mono text-xs text-[#0B162C]">{item.name}</td>
                  <td className="px-5 py-3 text-right font-mono tabular-nums text-xs text-[#475569]">
                    {Math.round(item.sizeBytes / 1024)} Ko
                  </td>
                  <td className="px-5 py-3 font-mono text-xs text-[#64748B]">
                    {item.createdAt ? new Date(item.createdAt).toLocaleDateString(locale) : '—'}
                  </td>
                  <td className="px-5 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => handleGenerateSignedPreview(item.path)}
                      className="inline-flex items-center gap-1 rounded-md border border-[#CBD3E1] px-2.5 py-1 text-xs font-medium text-[#0B162C] hover:bg-[#F4F6FA] cursor-pointer"
                    >
                      <Play className="w-3 h-3" aria-hidden="true" />
                      <span>{t('Lien signé', 'Signed URL')}</span>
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
