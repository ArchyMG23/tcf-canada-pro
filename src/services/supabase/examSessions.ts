import { getSupabaseClient, PENDING_SUPABASE_MESSAGE } from './client';
import { translateSupabaseError } from './errors';
import type { ServiceResult, TcfModuleCode } from '../../types';

/**
 * Examination session RPC wrappers aligned 1:1 with the confirmed PostgreSQL
 * signatures on project `ooaaprqrglvloucnnwrp`:
 * - start_exam_session(p_exercise uuid) -> uuid
 * - save_answer(p_session uuid, p_question uuid, p_option uuid, p_text text, p_data jsonb) -> void
 * - submit_exam_session(p_session uuid) -> void
 * - abandon_exam_session(p_session uuid) -> void
 *
 * Never simulates successful database writes.
 */

export interface StartedExamSession {
  sessionId: string;
  raw: unknown;
}

export async function startExamSessionRpc(payload: {
  moduleCode: TcfModuleCode;
  seriesId?: string | null;
  exerciseId?: string | null;
}): Promise<ServiceResult<StartedExamSession>> {
  const client = getSupabaseClient();
  if (!client) {
    return { data: null, error: PENDING_SUPABASE_MESSAGE, pendingIntegration: true };
  }

  if (!payload.exerciseId) {
    return {
      data: null,
      error: 'Sélectionnez d’abord un exercice publié pour démarrer une session d’examen.',
    };
  }

  const { data, error } = await client.rpc('start_exam_session', {
    p_exercise: payload.exerciseId,
  });

  if (error) {
    return { data: null, error: translateSupabaseError(error.message) };
  }

  const sessionId =
    typeof data === 'string'
      ? data
      : data && typeof data === 'object' && 'id' in data
        ? String((data as { id: unknown }).id)
        : data && typeof data === 'object' && 'session_id' in data
          ? String((data as { session_id: unknown }).session_id)
          : '';

  if (!sessionId) {
    return {
      data: null,
      error:
        'La création de la session d’examen n’a retourné aucun identifiant. Veuillez vérifier la configuration serveur.',
    };
  }

  return { data: { sessionId, raw: data }, error: null };
}

export async function saveAnswerRpc(payload: {
  sessionId: string;
  questionId: string | null;
  taskNumber?: 1 | 2 | 3 | null;
  selectedOptionId?: string | null;
  responseText?: string | null;
  audioStoragePath?: string | null;
}): Promise<ServiceResult<unknown>> {
  const client = getSupabaseClient();
  if (!client) {
    return { data: null, error: PENDING_SUPABASE_MESSAGE, pendingIntegration: true };
  }

  const extraData: Record<string, unknown> = {};
  if (payload.taskNumber !== undefined && payload.taskNumber !== null) {
    extraData.task_number = payload.taskNumber;
  }
  if (payload.audioStoragePath) {
    extraData.audio_storage_path = payload.audioStoragePath;
  }

  const { data, error } = await client.rpc('save_answer', {
    p_session: payload.sessionId,
    p_question: payload.questionId ?? null,
    p_option: payload.selectedOptionId ?? null,
    p_text: payload.responseText ?? null,
    p_data: Object.keys(extraData).length > 0 ? extraData : null,
  });

  if (error) {
    return { data: null, error: translateSupabaseError(error.message) };
  }

  return { data, error: null };
}

export async function submitExamSessionRpc(
  sessionId: string
): Promise<ServiceResult<unknown>> {
  const client = getSupabaseClient();
  if (!client) {
    return { data: null, error: PENDING_SUPABASE_MESSAGE, pendingIntegration: true };
  }

  const { data, error } = await client.rpc('submit_exam_session', {
    p_session: sessionId,
  });

  if (error) {
    return { data: null, error: translateSupabaseError(error.message) };
  }

  return { data, error: null };
}

export async function abandonExamSessionRpc(
  sessionId: string,
  _reason?: string
): Promise<ServiceResult<unknown>> {
  const client = getSupabaseClient();
  if (!client) {
    return { data: null, error: PENDING_SUPABASE_MESSAGE, pendingIntegration: true };
  }

  const { data, error } = await client.rpc('abandon_exam_session', {
    p_session: sessionId,
  });

  if (error) {
    return { data: null, error: translateSupabaseError(error.message) };
  }

  return { data, error: null };
}

/**
 * Vérifie localement (en complément des politiques RLS côté serveur)
 * qu'une correction ne peut jamais être affichée après une tentative vide
 * ou non soumise.
 */
export function canUnlockCorrection(params: {
  sessionStatus: 'idle' | 'in_progress' | 'submitted' | 'evaluated' | 'abandoned';
  answeredCount: number;
  serverAuthorized?: boolean;
}): { allowed: boolean; reasonFr: string; reasonEn: string } {
  if (params.answeredCount <= 0) {
    return {
      allowed: false,
      reasonFr: 'La correction reste verrouillée tant qu’aucune réponse n’a été enregistrée.',
      reasonEn: 'Correction stays locked while no answers have been recorded.',
    };
  }
  if (params.sessionStatus !== 'submitted' && params.sessionStatus !== 'evaluated') {
    return {
      allowed: false,
      reasonFr:
        'La correction est verrouillée jusqu’à la validation et la soumission complète de votre tentative.',
      reasonEn: 'Correction is locked until your attempt is validated and submitted.',
    };
  }
  if (!params.serverAuthorized) {
    return {
      allowed: false,
      reasonFr:
        'En attente de l’autorisation serveur (politiques d’accès) pour afficher la correction.',
      reasonEn: 'Awaiting server access verification before displaying the correction.',
    };
  }
  return {
    allowed: true,
    reasonFr: 'Correction déverrouillée.',
    reasonEn: 'Correction unlocked.',
  };
}
