import { getSupabaseClient, PENDING_SUPABASE_MESSAGE } from './client';
import { translateSupabaseError } from './errors';
import type { ServiceResult, StorageBucketName } from '../../types';

/**
 * Exact four private Supabase Storage buckets in project `tcf-canada-pro`
 * (ooaaprqrglvloucnnwrp). Never convert these buckets to public; all reads
 * use short-lived signed URLs governed by Storage RLS policies.
 */
export const PRIVATE_STORAGE_BUCKETS = {
  exerciseMedia: 'exercise-media',
  correctionMedia: 'correction-media',
  oralRecordings: 'oral-recordings',
  studentUploads: 'student-uploads',
} as const satisfies Record<string, StorageBucketName>;

export const STORAGE_BUCKETS = PRIVATE_STORAGE_BUCKETS;

const MAX_ASSET_BYTES = 50 * 1024 * 1024; // 50 MB
const MAX_AUDIO_BYTES = 25 * 1024 * 1024; // 25 MB
const BLOCKED_EXTENSIONS = new Set([
  '.html',
  '.htm',
  '.xhtml',
  '.svg',
  '.js',
  '.mjs',
  '.cjs',
  '.ts',
  '.php',
  '.sh',
  '.bat',
  '.cmd',
  '.ps1',
  '.exe',
  '.dll',
  '.xml',
]);

function isSafeStoragePath(objectPath: string): boolean {
  if (!objectPath || objectPath.length > 512) return false;
  if (objectPath !== objectPath.trim()) return false;
  if (
    objectPath.startsWith('/') ||
    objectPath.includes('..') ||
    objectPath.includes('\\') ||
    objectPath.includes('%') ||
    objectPath.includes('//')
  ) {
    return false;
  }
  if (!/^[a-zA-Z0-9._\-/]+$/.test(objectPath)) return false;
  return objectPath.split('/').every((seg) => seg.length > 0 && seg !== '.' && seg !== '..');
}

function isSafeSignedUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'https:') return true;
    return (
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
    );
  } catch {
    return false;
  }
}

function sanitizeFolderPath(folder: string): string {
  return folder
    .split('/')
    .map((segment) => segment.replace(/[^a-zA-Z0-9_-]/g, ''))
    .filter(Boolean)
    .join('/');
}

function hasBlockedExtension(fileName: string): boolean {
  const lower = fileName.toLowerCase();
  const dotIdx = lower.lastIndexOf('.');
  if (dotIdx === -1) return false;
  return BLOCKED_EXTENSIONS.has(lower.slice(dotIdx));
}

function isAllowedMimeForBucket(bucket: StorageBucketName, mimeType: string): boolean {
  const lower = mimeType.toLowerCase();
  if (bucket === PRIVATE_STORAGE_BUCKETS.oralRecordings) {
    return lower.startsWith('audio/');
  }
  if (!lower) return true;
  if (lower.includes('svg') || lower.includes('html') || lower.includes('javascript')) {
    return false;
  }
  return (
    lower === 'application/pdf' ||
    lower.startsWith('image/') ||
    lower.startsWith('audio/') ||
    lower.startsWith('video/')
  );
}

export async function uploadPrivateAsset(payload: {
  bucket: StorageBucketName;
  file: File;
  folder: string;
}): Promise<ServiceResult<{ path: string; bucket: StorageBucketName }>> {
  const client = getSupabaseClient();
  if (!client) {
    return { data: null, error: PENDING_SUPABASE_MESSAGE, pendingIntegration: true };
  }

  if (payload.file.size <= 0) {
    return { data: null, error: 'Le fichier sélectionné est vide.' };
  }
  if (payload.file.size > MAX_ASSET_BYTES) {
    return { data: null, error: 'Le fichier dépasse la limite autorisée (50 Mo).' };
  }
  if (hasBlockedExtension(payload.file.name)) {
    return { data: null, error: 'Ce type de fichier est interdit par sécurité.' };
  }
  if (!isAllowedMimeForBucket(payload.bucket, payload.file.type)) {
    return { data: null, error: 'Ce format de fichier n’est pas autorisé dans cet espace.' };
  }

  const safeName = payload.file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const cleanFolder = sanitizeFolderPath(payload.folder);
  const objectPath = cleanFolder
    ? `${cleanFolder}/${Date.now()}_${safeName}`
    : `${Date.now()}_${safeName}`;

  if (!isSafeStoragePath(objectPath)) {
    return { data: null, error: 'Chemin de fichier invalide.' };
  }

  const { error } = await client.storage.from(payload.bucket).upload(objectPath, payload.file, {
    upsert: false,
    contentType: payload.file.type || undefined,
  });

  if (error) {
    return { data: null, error: translateSupabaseError(error.message) };
  }

  return { data: { path: objectPath, bucket: payload.bucket }, error: null };
}

export async function uploadOralRecording(payload: {
  userId: string;
  sessionId: string | null;
  taskNumber: 1 | 2 | 3;
  audioBlob: Blob;
}): Promise<ServiceResult<{ path: string; bucket: StorageBucketName }>> {
  const client = getSupabaseClient();
  if (!client) {
    return { data: null, error: PENDING_SUPABASE_MESSAGE, pendingIntegration: true };
  }

  if (payload.audioBlob.size <= 0) {
    return { data: null, error: 'L’enregistrement audio est vide.' };
  }
  if (payload.audioBlob.size > MAX_AUDIO_BYTES) {
    return { data: null, error: 'L’enregistrement dépasse la taille maximale autorisée (25 Mo).' };
  }
  const blobMime = (payload.audioBlob.type || 'audio/webm').toLowerCase();
  if (!blobMime.startsWith('audio/')) {
    return { data: null, error: 'Format audio invalide pour cet enregistrement.' };
  }

  const safeUserId = payload.userId.replace(/[^a-zA-Z0-9_-]/g, '');
  if (!safeUserId) {
    return { data: null, error: 'Identifiant utilisateur invalide.' };
  }
  const sessionFolder = payload.sessionId
    ? payload.sessionId.replace(/[^a-zA-Z0-9_-]/g, '') || 'unassigned'
    : 'unassigned';
  const extension = blobMime.includes('ogg')
    ? 'ogg'
    : blobMime.includes('mp4')
      ? 'm4a'
      : 'webm';
  const objectPath = `${safeUserId}/${sessionFolder}/task_${payload.taskNumber}_${Date.now()}.${extension}`;

  if (!isSafeStoragePath(objectPath)) {
    return { data: null, error: 'Chemin d’enregistrement invalide.' };
  }

  const { error } = await client.storage
    .from(PRIVATE_STORAGE_BUCKETS.oralRecordings)
    .upload(objectPath, payload.audioBlob, {
      upsert: false,
      contentType: blobMime,
    });

  if (error) {
    return { data: null, error: translateSupabaseError(error.message) };
  }

  return {
    data: { path: objectPath, bucket: PRIVATE_STORAGE_BUCKETS.oralRecordings },
    error: null,
  };
}

export async function createSignedMediaUrl(
  bucket: StorageBucketName,
  objectPath: string,
  expiresInSeconds = 600
): Promise<ServiceResult<string>> {
  const client = getSupabaseClient();
  if (!client) {
    return { data: null, error: PENDING_SUPABASE_MESSAGE, pendingIntegration: true };
  }

  if (!isSafeStoragePath(objectPath)) {
    return { data: null, error: 'Chemin de fichier invalide.' };
  }

  const boundedExpiry = Math.min(Math.max(Math.floor(expiresInSeconds), 60), 3600);
  const { data, error } = await client.storage
    .from(bucket)
    .createSignedUrl(objectPath, boundedExpiry);

  if (error || !data?.signedUrl || !isSafeSignedUrl(data.signedUrl)) {
    return {
      data: null,
      error: translateSupabaseError(
        error?.message,
        'Impossible de générer le lien temporaire de lecture.'
      ),
    };
  }

  return { data: data.signedUrl, error: null };
}

export async function listPrivateBucketFiles(
  bucket: StorageBucketName,
  folder = ''
): Promise<ServiceResult<Array<{ name: string; path: string; sizeBytes: number; createdAt: string }>>> {
  const client = getSupabaseClient();
  if (!client) {
    return { data: [], error: PENDING_SUPABASE_MESSAGE, pendingIntegration: true };
  }

  const cleanFolder = sanitizeFolderPath(folder);
  const { data, error } = await client.storage.from(bucket).list(cleanFolder, {
    limit: 100,
    sortBy: { column: 'created_at', order: 'desc' },
  });

  if (error) {
    return { data: null, error: translateSupabaseError(error.message) };
  }

  return {
    data: (data ?? [])
      .filter((item) => item.name !== '.emptyFolderPlaceholder')
      .map((item) => ({
        name: item.name,
        path: cleanFolder ? `${cleanFolder}/${item.name}` : item.name,
        sizeBytes: typeof item.metadata?.size === 'number' ? item.metadata.size : 0,
        createdAt: item.created_at || '',
      })),
    error: null,
  };
}
