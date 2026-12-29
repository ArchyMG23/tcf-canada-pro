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

export async function uploadPrivateAsset(payload: {
  bucket: StorageBucketName;
  file: File;
  folder: string;
}): Promise<ServiceResult<{ path: string; bucket: StorageBucketName }>> {
  const client = getSupabaseClient();
  if (!client) {
    return { data: null, error: PENDING_SUPABASE_MESSAGE, pendingIntegration: true };
  }

  const safeName = payload.file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const cleanFolder = payload.folder
    .split('/')
    .map((segment) => segment.replace(/[^a-zA-Z0-9_-]/g, ''))
    .filter(Boolean)
    .join('/');
  const objectPath = cleanFolder
    ? `${cleanFolder}/${Date.now()}_${safeName}`
    : `${Date.now()}_${safeName}`;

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

  const sessionFolder = payload.sessionId
    ? payload.sessionId.replace(/[^a-zA-Z0-9_-]/g, '')
    : 'unassigned';
  const extension = payload.audioBlob.type.includes('ogg')
    ? 'ogg'
    : payload.audioBlob.type.includes('mp4')
      ? 'm4a'
      : 'webm';
  const objectPath = `${payload.userId}/${sessionFolder}/task_${payload.taskNumber}_${Date.now()}.${extension}`;

  const { error } = await client.storage
    .from(PRIVATE_STORAGE_BUCKETS.oralRecordings)
    .upload(objectPath, payload.audioBlob, {
      upsert: false,
      contentType: payload.audioBlob.type || 'audio/webm',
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
  expiresInSeconds = 3600
): Promise<ServiceResult<string>> {
  const client = getSupabaseClient();
  if (!client) {
    return { data: null, error: PENDING_SUPABASE_MESSAGE, pendingIntegration: true };
  }

  if (!objectPath || objectPath.startsWith('/') || objectPath.includes('..')) {
    return { data: null, error: 'Chemin de fichier invalide.' };
  }

  const { data, error } = await client.storage
    .from(bucket)
    .createSignedUrl(objectPath, expiresInSeconds);

  if (error || !data?.signedUrl) {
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

  const { data, error } = await client.storage.from(bucket).list(folder, {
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
        path: folder ? `${folder}/${item.name}` : item.name,
        sizeBytes: typeof item.metadata?.size === 'number' ? item.metadata.size : 0,
        createdAt: item.created_at || '',
      })),
    error: null,
  };
}
