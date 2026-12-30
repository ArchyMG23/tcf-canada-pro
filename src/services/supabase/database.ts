import { getSupabaseClient, PENDING_SUPABASE_MESSAGE } from './client';
import { translateSupabaseError } from './errors';
import type {
  AdminActivityLog,
  CandidateSubscription,
  ContentStatus,
  Correction,
  CorrectionItemRecord,
  CorrectionMediaItem,
  ExamCategory,
  ExamResult,
  ExamSession,
  Exercise,
  ExerciseQuestion,
  ExerciseSeries,
  OralRecordingRecord,
  PaymentTransaction,
  RegisteredDevice,
  ServiceResult,
  SubscriptionPlanCode,
  TcfModuleCode,
  UserProfile,
} from '../../types';

/**
 * Repository wrappers aligned 1:1 with the real 25-table PostgreSQL schema
 * inspected from project `tcf-canada-pro` (`ooaaprqrglvloucnnwrp`).
 * Never returns fabricated mock rows and never creates/alters remote tables.
 */

interface RawCategoryRow {
  id: string;
  code: string;
  name: string;
  slug: string;
  description: string | null;
  display_order: number;
  is_active: boolean;
}

function normalizeModuleCode(code: string | null | undefined): TcfModuleCode {
  if (code === 'CO' || code === 'CE' || code === 'EO' || code === 'EE') {
    return code;
  }
  return 'CO';
}

function normalizePlanCode(value: string | null | undefined): SubscriptionPlanCode {
  const upper = (value || '').toUpperCase();
  if (upper.includes('GOLD')) return 'GOLD';
  if (upper.includes('SILVER')) return 'SILVER';
  return 'BRONZE';
}

async function fetchCategoryMaps(): Promise<{
  byId: Map<string, TcfModuleCode>;
  byCode: Map<TcfModuleCode, string>;
  rows: RawCategoryRow[];
  error: string | null;
}> {
  const client = getSupabaseClient();
  const byId = new Map<string, TcfModuleCode>();
  const byCode = new Map<TcfModuleCode, string>();
  if (!client) {
    return { byId, byCode, rows: [], error: PENDING_SUPABASE_MESSAGE };
  }

  const { data, error } = await client
    .from('exercise_categories')
    .select('id, code, name, slug, description, display_order, is_active')
    .order('display_order', { ascending: true });

  if (error) {
    return { byId, byCode, rows: [], error: translateSupabaseError(error.message) };
  }

  const rows = (data ?? []) as RawCategoryRow[];
  for (const row of rows) {
    const mod = normalizeModuleCode(row.code);
    byId.set(String(row.id), mod);
    byCode.set(mod, String(row.id));
  }
  return { byId, byCode, rows, error: null };
}

function defaultExerciseTypeForModule(moduleCode: TcfModuleCode): string {
  switch (moduleCode) {
    case 'CO':
      return 'listening_qcm';
    case 'CE':
      return 'reading_qcm';
    case 'EO':
      return 'speaking';
    case 'EE':
      return 'writing';
  }
}

function inferMediaType(pathOrUrl: string): 'pdf' | 'image' | 'audio' | 'video' {
  const lower = pathOrUrl.toLowerCase();
  if (lower.endsWith('.pdf')) return 'pdf';
  if (/\.(mp3|wav|ogg|m4a|webm)$/.test(lower)) return 'audio';
  if (/\.(mp4|mov|avi|mkv)$/.test(lower)) return 'video';
  return 'image';
}

function inferMimeType(pathOrUrl: string, fallback: 'pdf' | 'image' | 'audio' | 'video'): string {
  const lower = pathOrUrl.toLowerCase();
  if (lower.endsWith('.pdf')) return 'application/pdf';
  if (lower.endsWith('.mp3')) return 'audio/mpeg';
  if (lower.endsWith('.wav')) return 'audio/wav';
  if (lower.endsWith('.ogg')) return 'audio/ogg';
  if (lower.endsWith('.m4a')) return 'audio/mp4';
  if (lower.endsWith('.webm')) return 'audio/webm';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.mp4')) return 'video/mp4';
  if (fallback === 'pdf') return 'application/pdf';
  if (fallback === 'audio') return 'audio/mpeg';
  if (fallback === 'video') return 'video/mp4';
  return 'image/png';
}

function extractFileName(pathOrUrl: string): string {
  const cleaned = pathOrUrl.split('?')[0];
  const parts = cleaned.split('/');
  return parts[parts.length - 1] || 'media';
}

export async function listSubscriptionPlans(): Promise<
  ServiceResult<
    Array<{
      id: string;
      name: string;
      slug: string;
      price: number;
      currency: string;
      durationDays: number;
      description: string | null;
      isActive: boolean;
    }>
  >
> {
  const client = getSupabaseClient();
  if (!client) {
    return { data: [], error: PENDING_SUPABASE_MESSAGE, pendingIntegration: true };
  }
  const { data, error } = await client
    .from('subscription_plans')
    .select('id, name, slug, price, currency, duration_days, description, is_active')
    .order('duration_days', { ascending: true });

  if (error) return { data: null, error: translateSupabaseError(error.message) };

  return {
    data: (data ?? []).map((row) => ({
      id: String(row.id),
      name: String(row.name),
      slug: String(row.slug),
      price: Number(row.price),
      currency: String(row.currency || 'XAF'),
      durationDays: Number(row.duration_days),
      description: row.description ? String(row.description) : null,
      isActive: Boolean(row.is_active),
    })),
    error: null,
  };
}

export async function listExamCategories(): Promise<ServiceResult<ExamCategory[]>> {
  const client = getSupabaseClient();
  if (!client) {
    return { data: [], error: PENDING_SUPABASE_MESSAGE, pendingIntegration: true };
  }
  const catMaps = await fetchCategoryMaps();
  if (catMaps.error) return { data: null, error: catMaps.error };

  return {
    data: catMaps.rows.map((row) => ({
      id: String(row.id),
      moduleCode: normalizeModuleCode(row.code),
      name: String(row.name),
      description: row.description ? String(row.description) : null,
      sortOrder: typeof row.display_order === 'number' ? row.display_order : 0,
    })),
    error: null,
  };
}

export async function listExerciseSeries(
  moduleCode?: TcfModuleCode,
  publishedOnly = false
): Promise<ServiceResult<ExerciseSeries[]>> {
  const client = getSupabaseClient();
  if (!client) {
    return { data: [], error: PENDING_SUPABASE_MESSAGE, pendingIntegration: true };
  }

  const catMaps = await fetchCategoryMaps();
  if (catMaps.error) return { data: null, error: catMaps.error };

  let query = client
    .from('exercise_series')
    .select('id, category_id, title, description, instructions, duration_minutes, total_questions, display_order, status, updated_at')
    .order('display_order', { ascending: true });

  if (moduleCode) {
    const categoryId = catMaps.byCode.get(moduleCode);
    if (!categoryId) return { data: [], error: null };
    query = query.eq('category_id', categoryId);
  }
  if (publishedOnly) {
    query = query.eq('status', 'published');
  }

  const { data, error } = await query;
  if (error) return { data: null, error: translateSupabaseError(error.message) };

  return {
    data: (data ?? []).map((row) => ({
      id: String(row.id),
      moduleCode: catMaps.byId.get(String(row.category_id)) ?? moduleCode ?? 'CO',
      categoryId: row.category_id ? String(row.category_id) : null,
      title: String(row.title),
      description: row.description ? String(row.description) : null,
      status: row.status as ContentStatus,
      displayOrder: typeof row.display_order === 'number' ? row.display_order : 1,
      exerciseCount: typeof row.total_questions === 'number' ? row.total_questions : 0,
      updatedAt: String(row.updated_at || ''),
    })),
    error: null,
  };
}

export async function listExercises(
  moduleCode?: TcfModuleCode,
  publishedOnly = true
): Promise<ServiceResult<Exercise[]>> {
  const client = getSupabaseClient();
  if (!client) {
    return { data: [], error: PENDING_SUPABASE_MESSAGE, pendingIntegration: true };
  }

  const catMaps = await fetchCategoryMaps();
  if (catMaps.error) return { data: null, error: catMaps.error };

  let query = client
    .from('exercises')
    .select(
      'id, series_id, category_id, title, description, exercise_type, instructions, duration_minutes, display_order, status, updated_at'
    )
    .order('display_order', { ascending: true });

  if (moduleCode) {
    const categoryId = catMaps.byCode.get(moduleCode);
    if (!categoryId) return { data: [], error: null };
    query = query.eq('category_id', categoryId);
  }
  if (publishedOnly) query = query.eq('status', 'published');

  const { data, error } = await query;
  if (error) return { data: null, error: translateSupabaseError(error.message) };

  const rows = data ?? [];
  const exerciseIds = rows.map((r) => String(r.id));

  // Hydrate sections, questions, options, and media strictly from real tables when exercises exist.
  const sectionsByExercise = new Map<
    string,
    Array<{
      display_order: number;
      preparation_time_seconds: number | null;
      response_time_seconds: number | null;
    }>
  >();
  const questionsByExercise = new Map<string, ExerciseQuestion[]>();
  const mediaByExercise = new Map<
    string,
    Array<{
      question_id: string | null;
      storage_path: string;
      media_type: string;
      file_name: string;
    }>
  >();

  if (exerciseIds.length > 0) {
    const [secRes, qRes, mRes] = await Promise.all([
      client
        .from('exercise_sections')
        .select('exercise_id, display_order, preparation_time_seconds, response_time_seconds')
        .in('exercise_id', exerciseIds)
        .order('display_order', { ascending: true }),
      client
        .from('exercise_questions')
        .select('id, exercise_id, section_id, question_text, question_type, instructions, points, display_order')
        .in('exercise_id', exerciseIds)
        .order('display_order', { ascending: true }),
      client
        .from('exercise_media')
        .select('exercise_id, section_id, question_id, file_name, storage_path, media_type, display_order')
        .in('exercise_id', exerciseIds)
        .order('display_order', { ascending: true }),
    ]);

    const secondaryError = secRes.error || qRes.error || mRes.error;
    if (secondaryError) {
      return { data: null, error: translateSupabaseError(secondaryError.message) };
    }

    for (const s of secRes.data ?? []) {
      const eid = String(s.exercise_id);
      const list = sectionsByExercise.get(eid) ?? [];
      list.push({
        display_order: Number(s.display_order || 1),
        preparation_time_seconds:
          typeof s.preparation_time_seconds === 'number' ? s.preparation_time_seconds : null,
        response_time_seconds:
          typeof s.response_time_seconds === 'number' ? s.response_time_seconds : null,
      });
      sectionsByExercise.set(eid, list);
    }

    for (const m of mRes.data ?? []) {
      const eid = String(m.exercise_id);
      const list = mediaByExercise.get(eid) ?? [];
      list.push({
        question_id: m.question_id ? String(m.question_id) : null,
        storage_path: String(m.storage_path),
        media_type: String(m.media_type),
        file_name: String(m.file_name || 'media'),
      });
      mediaByExercise.set(eid, list);
    }

    const qRows = qRes.data ?? [];
    const optionsByQuestion = new Map<string, Array<{ id: string; label: string; text: string }>>();
    if (qRows.length > 0) {
      const qIds = qRows.map((q) => String(q.id));
      const optRes = await client
        .from('question_options')
        .select('id, question_id, option_text, display_order')
        .in('question_id', qIds)
        .order('display_order', { ascending: true });

      if (optRes.error) {
        return { data: null, error: translateSupabaseError(optRes.error.message) };
      }

      const labels = ['A', 'B', 'C', 'D', 'E', 'F'];
      for (const opt of optRes.data ?? []) {
        const qid = String(opt.question_id);
        const list = optionsByQuestion.get(qid) ?? [];
        list.push({
          id: String(opt.id),
          label: labels[list.length] ?? String(list.length + 1),
          text: String(opt.option_text),
        });
        optionsByQuestion.set(qid, list);
      }
    }

    for (const q of qRows) {
      const eid = String(q.exercise_id);
      const qid = String(q.id);
      const qMedia = (mediaByExercise.get(eid) ?? []).filter((m) => m.question_id === qid);
      const list = questionsByExercise.get(eid) ?? [];
      list.push({
        id: qid,
        exerciseId: eid,
        sortOrder: Number(q.display_order || 1),
        prompt: String(q.question_text || ''),
        questionType: q.question_type ? String(q.question_type) : 'multiple_choice',
        instructions: q.instructions ? String(q.instructions) : null,
        options: optionsByQuestion.get(qid) ?? [],
        audioUrl: qMedia.find((m) => m.media_type === 'audio')?.storage_path ?? null,
        imageUrl: qMedia.find((m) => m.media_type === 'image')?.storage_path ?? null,
        documentUrl:
          qMedia.find((m) => m.media_type === 'pdf' || m.media_type === 'document')?.storage_path ??
          null,
        points: typeof q.points === 'number' ? q.points : null,
      });
      questionsByExercise.set(eid, list);
    }
  }

  return {
    data: rows.map((row) => {
      const id = String(row.id);
      const exMedia = (mediaByExercise.get(id) ?? []).filter((m) => !m.question_id);
      const firstSection = (sectionsByExercise.get(id) ?? [])[0];
      const mod = catMaps.byId.get(String(row.category_id)) ?? moduleCode ?? 'CO';
      const inferredTask =
        firstSection && (firstSection.display_order === 1 || firstSection.display_order === 2 || firstSection.display_order === 3)
          ? (firstSection.display_order as 1 | 2 | 3)
          : null;

      return {
        id,
        seriesId: row.series_id ? String(row.series_id) : null,
        moduleCode: mod,
        taskNumber: mod === 'EO' || mod === 'EE' ? inferredTask : null,
        title: String(row.title),
        instructions: String(row.instructions || row.description || ''),
        status: row.status as ContentStatus,
        displayOrder: typeof row.display_order === 'number' ? row.display_order : 1,
        durationSeconds:
          firstSection?.response_time_seconds ??
          (typeof row.duration_minutes === 'number' ? row.duration_minutes * 60 : null),
        preparationSeconds: firstSection?.preparation_time_seconds ?? null,
        minWords: null,
        maxWords: null,
        audioUrl: exMedia.find((m) => m.media_type === 'audio')?.storage_path ?? null,
        documentUrl:
          exMedia.find((m) => m.media_type === 'pdf' || m.media_type === 'document')?.storage_path ??
          null,
        imageUrl: exMedia.find((m) => m.media_type === 'image')?.storage_path ?? null,
        videoUrl: exMedia.find((m) => m.media_type === 'video')?.storage_path ?? null,
        resources: exMedia.map((m) => ({
          label: m.file_name,
          url: m.storage_path,
          type:
            m.media_type === 'audio' || m.media_type === 'video' || m.media_type === 'image'
              ? m.media_type
              : 'pdf',
        })),
        questions: questionsByExercise.get(id) ?? [],
        updatedAt: String(row.updated_at || ''),
      };
    }),
    error: null,
  };
}

export async function listCorrections(): Promise<ServiceResult<Correction[]>> {
  const client = getSupabaseClient();
  if (!client) {
    return { data: [], error: PENDING_SUPABASE_MESSAGE, pendingIntegration: true };
  }
  const { data, error } = await client
    .from('corrections')
    .select('id, exercise_id, title, general_explanation, correction_type, status, updated_at')
    .order('updated_at', { ascending: false });
  if (error) return { data: null, error: translateSupabaseError(error.message) };

  const rows = data ?? [];
  const mediaByCorrection = new Map<string, CorrectionMediaItem[]>();

  if (rows.length > 0) {
    const corrIds = rows.map((r) => String(r.id));
    const mediaRes = await client
      .from('correction_media')
      .select('id, correction_id, file_name, storage_path, media_type, display_order')
      .in('correction_id', corrIds)
      .order('display_order', { ascending: true });

    if (mediaRes.error) {
      return { data: null, error: translateSupabaseError(mediaRes.error.message) };
    }
    for (const m of mediaRes.data ?? []) {
      const cid = String(m.correction_id);
      const list = mediaByCorrection.get(cid) ?? [];
      list.push({
        id: String(m.id),
        fileName: String(m.file_name || 'media'),
        storagePath: String(m.storage_path),
        mediaType: String(m.media_type || 'document'),
      });
      mediaByCorrection.set(cid, list);
    }
  }

  return {
    data: rows.map((row) => {
      const id = String(row.id);
      const files = mediaByCorrection.get(id) ?? [];
      return {
        id,
        exerciseId: String(row.exercise_id),
        title: String(row.title),
        body: String(row.general_explanation || ''),
        modelResponse: null,
        answerKey: null,
        status: row.status as ContentStatus,
        correctionType: row.correction_type ? String(row.correction_type) : undefined,
        mediaPath: files[0]?.storagePath ?? null,
        mediaFiles: files,
        updatedAt: String(row.updated_at || ''),
      };
    }),
    error: null,
  };
}

export async function listCorrectionItems(
  correctionId: string
): Promise<ServiceResult<CorrectionItemRecord[]>> {
  const client = getSupabaseClient();
  if (!client) {
    return { data: [], error: PENDING_SUPABASE_MESSAGE, pendingIntegration: true };
  }
  const { data, error } = await client
    .from('correction_items')
    .select('id, correction_id, exercise_id, question_id, correct_answer, explanation, points, display_order')
    .eq('correction_id', correctionId)
    .order('display_order', { ascending: true });
  if (error) return { data: null, error: translateSupabaseError(error.message) };

  return {
    data: (data ?? []).map((row) => ({
      id: String(row.id),
      correctionId: String(row.correction_id),
      exerciseId: String(row.exercise_id),
      questionId: String(row.question_id),
      correctAnswer: row.correct_answer ? String(row.correct_answer) : null,
      explanation: row.explanation ? String(row.explanation) : null,
      points: typeof row.points === 'number' ? row.points : row.points ? Number(row.points) : null,
      displayOrder: Number(row.display_order || 1),
    })),
    error: null,
  };
}

export async function saveCorrectionItem(payload: {
  id?: string;
  correctionId: string;
  exerciseId: string;
  questionId: string;
  correctAnswer?: string | null;
  explanation?: string | null;
  points?: number | null;
  displayOrder: number;
}): Promise<ServiceResult<{ id: string }>> {
  const client = getSupabaseClient();
  if (!client) {
    return { data: null, error: PENDING_SUPABASE_MESSAGE, pendingIntegration: true };
  }
  const rowPayload = {
    correction_id: payload.correctionId,
    exercise_id: payload.exerciseId,
    question_id: payload.questionId,
    correct_answer: payload.correctAnswer?.trim() || null,
    explanation: payload.explanation?.trim() || null,
    points: payload.points ?? null,
    display_order: payload.displayOrder,
  };
  if (payload.id) {
    const { error } = await client
      .from('correction_items')
      .update(rowPayload)
      .eq('id', payload.id);
    if (error) return { data: null, error: translateSupabaseError(error.message) };
    return { data: { id: payload.id }, error: null };
  }
  const { data, error } = await client
    .from('correction_items')
    .insert(rowPayload)
    .select('id')
    .single();
  if (error) return { data: null, error: translateSupabaseError(error.message) };
  return { data: { id: String(data.id) }, error: null };
}

export async function deleteCorrectionItem(itemId: string): Promise<ServiceResult<boolean>> {
  const client = getSupabaseClient();
  if (!client) {
    return { data: null, error: PENDING_SUPABASE_MESSAGE, pendingIntegration: true };
  }
  const { error } = await client.from('correction_items').delete().eq('id', itemId);
  if (error) return { data: null, error: translateSupabaseError(error.message) };
  return { data: true, error: null };
}

export async function listRegisteredDevices(
  userId: string
): Promise<ServiceResult<RegisteredDevice[]>> {
  const client = getSupabaseClient();
  if (!client) {
    return { data: [], error: PENDING_SUPABASE_MESSAGE, pendingIntegration: true };
  }
  const { data, error } = await client
    .from('device_registrations')
    .select(
      'id, user_id, device_identifier, device_name, device_type, is_active, registered_at, last_seen_at'
    )
    .eq('user_id', userId)
    .order('last_seen_at', { ascending: false });
  if (error) return { data: null, error: translateSupabaseError(error.message) };

  return {
    data: (data ?? []).map((row) => ({
      id: String(row.id),
      userId: String(row.user_id),
      deviceFingerprint: String(row.device_identifier),
      deviceLabel: String(row.device_name || 'Appareil enregistré'),
      userAgent: String(row.device_type || ''),
      isActive: Boolean(row.is_active),
      registeredAt: String(row.registered_at || ''),
      lastSeenAt: String(row.last_seen_at || ''),
    })),
    error: null,
  };
}

export async function listCandidateSubscriptions(
  userId?: string
): Promise<ServiceResult<CandidateSubscription[]>> {
  const client = getSupabaseClient();
  if (!client) {
    return { data: [], error: PENDING_SUPABASE_MESSAGE, pendingIntegration: true };
  }
  const plansRes = await listSubscriptionPlans();
  if (plansRes.error) {
    return { data: null, error: plansRes.error };
  }
  const planSlugById = new Map<string, { slug: string; name: string }>();
  for (const p of plansRes.data ?? []) {
    planSlugById.set(p.id, { slug: p.slug || p.name, name: p.name });
  }

  let query = client
    .from('subscriptions')
    .select('id, user_id, plan_id, status, starts_at, expires_at, payment_id, updated_at')
    .order('created_at', { ascending: false });

  if (userId) query = query.eq('user_id', userId);
  const { data, error } = await query;
  if (error) return { data: null, error: translateSupabaseError(error.message) };

  return {
    data: (data ?? []).map((row) => {
      const planMeta = planSlugById.get(String(row.plan_id));
      return {
        id: String(row.id),
        userId: String(row.user_id),
        planCode: normalizePlanCode(planMeta?.slug),
        planName: planMeta?.name,
        status: row.status as CandidateSubscription['status'],
        startedAt: row.starts_at ? String(row.starts_at) : null,
        expiresAt: row.expires_at ? String(row.expires_at) : null,
        paymentReference: row.payment_id ? String(row.payment_id) : null,
        serverVerifiedAt: row.updated_at ? String(row.updated_at) : null,
      };
    }),
    error: null,
  };
}

/**
 * UI display safeguard: treats a subscription as currently active only when its
 * server status is 'active' AND expires_at is either absent or in the future.
 * Real entitlement expiration must still be enforced server-side in Supabase SQL/RLS.
 */
export function isSubscriptionCurrentlyActive(sub: CandidateSubscription): boolean {
  if (sub.status !== 'active') return false;
  if (!sub.expiresAt) return true;
  const expiresMs = new Date(sub.expiresAt).getTime();
  return Number.isFinite(expiresMs) && expiresMs > Date.now();
}

export async function listPaymentTransactions(): Promise<ServiceResult<PaymentTransaction[]>> {
  const client = getSupabaseClient();
  if (!client) {
    return { data: [], error: PENDING_SUPABASE_MESSAGE, pendingIntegration: true };
  }
  const { data, error } = await client
    .from('payment_transactions')
    .select(
      'id, user_id, subscription_id, provider, provider_transaction_id, amount, currency, status, payment_method, confirmed_at, created_at'
    )
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) return { data: null, error: translateSupabaseError(error.message) };

  return {
    data: (data ?? []).map((row) => ({
      id: String(row.id),
      userId: row.user_id ? String(row.user_id) : null,
      subscriptionId: row.subscription_id ? String(row.subscription_id) : null,
      provider: row.provider ? String(row.provider) : null,
      providerTransactionId: row.provider_transaction_id ? String(row.provider_transaction_id) : null,
      amount: Number(row.amount || 0),
      currency: String(row.currency || 'XAF'),
      status: String(row.status || ''),
      paymentMethod: row.payment_method ? String(row.payment_method) : null,
      confirmedAt: row.confirmed_at ? String(row.confirmed_at) : null,
      createdAt: String(row.created_at || ''),
    })),
    error: null,
  };
}

export async function listAdminActivityLogs(
  limit = 15
): Promise<ServiceResult<AdminActivityLog[]>> {
  const client = getSupabaseClient();
  if (!client) {
    return { data: [], error: PENDING_SUPABASE_MESSAGE, pendingIntegration: true };
  }
  const { data, error } = await client
    .from('admin_activity_logs')
    .select('id, admin_id, action, entity_type, entity_id, details, created_at')
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) return { data: null, error: translateSupabaseError(error.message) };

  return {
    data: (data ?? []).map((row) => ({
      id: String(row.id),
      adminId: row.admin_id ? String(row.admin_id) : null,
      action: String(row.action || ''),
      entityType: String(row.entity_type || ''),
      entityId: row.entity_id ? String(row.entity_id) : null,
      details:
        row.details && typeof row.details === 'object'
          ? (row.details as Record<string, unknown>)
          : null,
      createdAt: String(row.created_at || ''),
    })),
    error: null,
  };
}

export async function listExamSessions(userId?: string): Promise<ServiceResult<ExamSession[]>> {
  const client = getSupabaseClient();
  if (!client) {
    return { data: [], error: PENDING_SUPABASE_MESSAGE, pendingIntegration: true };
  }
  let query = client
    .from('exam_sessions')
    .select('id, user_id, exercise_id, series_id, status, started_at, completed_at')
    .order('started_at', { ascending: false });

  if (userId) query = query.eq('user_id', userId);
  const { data, error } = await query;
  if (error) return { data: null, error: translateSupabaseError(error.message) };

  const rows = data ?? [];
  const exIds = Array.from(new Set(rows.map((r) => String(r.exercise_id)).filter(Boolean)));
  const exMetaMap = new Map<string, { title: string; moduleCode: TcfModuleCode }>();

  if (exIds.length > 0) {
    const [catMaps, exRes] = await Promise.all([
      fetchCategoryMaps(),
      client.from('exercises').select('id, title, category_id').in('id', exIds),
    ]);
    if (catMaps.error) return { data: null, error: catMaps.error };
    if (exRes.error) return { data: null, error: translateSupabaseError(exRes.error.message) };
    for (const ex of exRes.data ?? []) {
      exMetaMap.set(String(ex.id), {
        title: String(ex.title || ''),
        moduleCode: catMaps.byId.get(String(ex.category_id)) ?? 'CO',
      });
    }
  }

  return {
    data: rows.map((row) => {
      const meta = exMetaMap.get(String(row.exercise_id));
      return {
        id: String(row.id),
        userId: String(row.user_id),
        moduleCode: meta?.moduleCode ?? 'CO',
        exerciseId: row.exercise_id ? String(row.exercise_id) : null,
        exerciseTitle: meta?.title ?? '',
        status: row.status as ExamSession['status'],
        startedAt: String(row.started_at || ''),
        completedAt: row.completed_at ? String(row.completed_at) : null,
      };
    }),
    error: null,
  };
}

export async function listExamResults(userId?: string): Promise<ServiceResult<ExamResult[]>> {
  const client = getSupabaseClient();
  if (!client) {
    return { data: [], error: PENDING_SUPABASE_MESSAGE, pendingIntegration: true };
  }
  const catMaps = await fetchCategoryMaps();
  if (catMaps.error) return { data: null, error: catMaps.error };

  let query = client
    .from('exam_results')
    .select(
      'id, session_id, user_id, category_id, score, maximum_score, percentage, level_estimate, feedback, result_details, is_official, created_at'
    )
    .order('created_at', { ascending: false });

  if (userId) query = query.eq('user_id', userId);
  const { data, error } = await query;
  if (error) return { data: null, error: translateSupabaseError(error.message) };

  return {
    data: (data ?? []).map((row) => ({
      id: String(row.id),
      sessionId: row.session_id ? String(row.session_id) : '',
      userId: String(row.user_id),
      candidateName: '',
      candidateEmail: '',
      moduleCode: catMaps.byId.get(String(row.category_id)) ?? 'CO',
      date: String(row.created_at || ''),
      scoreValue: typeof row.score === 'number' ? row.score : row.score ? Number(row.score) : null,
      scoreScaleMax:
        typeof row.maximum_score === 'number'
          ? row.maximum_score
          : row.maximum_score
            ? Number(row.maximum_score)
            : null,
      percentage:
        typeof row.percentage === 'number'
          ? row.percentage
          : row.percentage
            ? Number(row.percentage)
            : null,
      isOfficialResult: Boolean(row.is_official),
      skills: [],
      feedback: row.feedback ? String(row.feedback) : null,
    })),
    error: null,
  };
}

export async function listOralRecordings(
  userId: string
): Promise<ServiceResult<OralRecordingRecord[]>> {
  const client = getSupabaseClient();
  if (!client) {
    return { data: [], error: PENDING_SUPABASE_MESSAGE, pendingIntegration: true };
  }
  const { data, error } = await client
    .from('oral_recordings')
    .select(
      'id, user_id, session_id, exercise_id, section_id, storage_path, file_name, duration_seconds, status, created_at'
    )
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  if (error) return { data: null, error: translateSupabaseError(error.message) };

  return {
    data: (data ?? []).map((row) => ({
      id: String(row.id),
      userId: String(row.user_id),
      exerciseId: row.exercise_id ? String(row.exercise_id) : null,
      exerciseTitle: String(row.file_name || ''),
      taskNumber: null,
      storagePath: String(row.storage_path || ''),
      durationSeconds: typeof row.duration_seconds === 'number' ? row.duration_seconds : 0,
      createdAt: String(row.created_at || ''),
      feedbackStatus: row.status === 'reviewed' ? 'reviewed' : 'pending',
    })),
    error: null,
  };
}

export async function listAllProfiles(): Promise<ServiceResult<UserProfile[]>> {
  const client = getSupabaseClient();
  if (!client) {
    return { data: [], error: PENDING_SUPABASE_MESSAGE, pendingIntegration: true };
  }
  const [profilesRes, rolesRes] = await Promise.all([
    client
      .from('profiles')
      .select('id, email, full_name, phone, account_status, restriction_reason, created_at')
      .order('created_at', { ascending: false }),
    client.from('user_roles').select('user_id, role'),
  ]);

  if (profilesRes.error) {
    return { data: null, error: translateSupabaseError(profilesRes.error.message) };
  }
  if (rolesRes.error) {
    return { data: null, error: translateSupabaseError(rolesRes.error.message) };
  }

  const roleMap = new Map<string, UserProfile['role']>();
  for (const r of rolesRes.data ?? []) {
    const uid = String(r.user_id);
    const current = roleMap.get(uid);
    if (r.role === 'super_admin') roleMap.set(uid, 'super_admin');
    else if (r.role === 'admin' && current !== 'super_admin') roleMap.set(uid, 'admin');
    else if (!current) roleMap.set(uid, 'candidate');
  }

  return {
    data: (profilesRes.data ?? []).map((row) => {
      const id = String(row.id);
      return {
        id,
        email: String(row.email || ''),
        fullName: row.full_name ? String(row.full_name) : null,
        phone: row.phone ? String(row.phone) : null,
        targetNclc: null,
        accountStatus: row.account_status ? String(row.account_status) : null,
        restrictionReason: row.restriction_reason ? String(row.restriction_reason) : null,
        role: roleMap.get(id) ?? 'candidate',
        createdAt: String(row.created_at || ''),
      };
    }),
    error: null,
  };
}

export async function updateProfileAccountStatus(
  targetUserId: string,
  accountStatus: 'active' | 'restricted' | 'suspended',
  restrictionReason?: string | null
): Promise<ServiceResult<boolean>> {
  const client = getSupabaseClient();
  if (!client) {
    return { data: null, error: PENDING_SUPABASE_MESSAGE, pendingIntegration: true };
  }
  const { error } = await client
    .from('profiles')
    .update({
      account_status: accountStatus,
      restriction_reason:
        accountStatus === 'active' ? null : restrictionReason?.trim() || null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', targetUserId);

  if (error) return { data: null, error: translateSupabaseError(error.message) };
  return { data: true, error: null };
}

export async function updateCandidateProfile(
  userId: string,
  updates: { fullName?: string; phone?: string; targetNclc?: number | null }
): Promise<ServiceResult<boolean>> {
  const client = getSupabaseClient();
  if (!client) {
    return { data: null, error: PENDING_SUPABASE_MESSAGE, pendingIntegration: true };
  }
  const { error } = await client
    .from('profiles')
    .update({
      full_name: updates.fullName?.trim() || null,
      phone: updates.phone?.trim() || null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', userId);

  if (error) return { data: null, error: translateSupabaseError(error.message) };
  return { data: true, error: null };
}

/**
 * Replaces nonexistent `written_drafts` with real `student_answers` persistence
 * when a verified exam session, exercise, and question ID exist.
 */
export async function saveWrittenDraft(payload: {
  sessionId?: string | null;
  userId: string;
  exerciseId: string | null;
  questionId?: string | null;
  taskNumber: 1 | 2 | 3;
  content: string;
}): Promise<ServiceResult<boolean>> {
  const client = getSupabaseClient();
  if (!client) {
    return { data: null, error: PENDING_SUPABASE_MESSAGE, pendingIntegration: true };
  }
  if (!payload.sessionId || !payload.exerciseId || !payload.questionId) {
    return {
      data: null,
      error:
        'Démarrez une session d’examen liée à une tâche publiée pour sauvegarder votre réponse dans student_answers.',
    };
  }
  const { error } = await client.from('student_answers').upsert({
    session_id: payload.sessionId,
    exercise_id: payload.exerciseId,
    question_id: payload.questionId,
    answer_text: payload.content,
    updated_at: new Date().toISOString(),
  });
  if (error) return { data: null, error: translateSupabaseError(error.message) };
  return { data: true, error: null };
}

/* ============================================================================
 * Admin CRUD wrappers aligned with the real 25-table schema.
 * Never creates duplicate tables or simulates local writes.
 * ========================================================================== */

export async function createExerciseSeries(payload: {
  moduleCode: TcfModuleCode;
  categoryId?: string | null;
  title: string;
  description?: string | null;
  displayOrder?: number;
  status: ContentStatus;
}): Promise<ServiceResult<{ id: string }>> {
  const client = getSupabaseClient();
  if (!client) {
    return { data: null, error: PENDING_SUPABASE_MESSAGE, pendingIntegration: true };
  }
  if (!payload.title.trim()) {
    return { data: null, error: 'Le titre de la série est obligatoire.' };
  }
  const catMaps = await fetchCategoryMaps();
  const resolvedCategoryId = payload.categoryId || catMaps.byCode.get(payload.moduleCode) || null;
  if (!resolvedCategoryId) {
    return { data: null, error: 'Catégorie d’épreuve introuvable dans exercise_categories.' };
  }

  const { data, error } = await client
    .from('exercise_series')
    .insert({
      category_id: resolvedCategoryId,
      title: payload.title.trim(),
      description: payload.description?.trim() || null,
      status: payload.status,
      display_order: payload.displayOrder && payload.displayOrder > 0 ? payload.displayOrder : 1,
      updated_at: new Date().toISOString(),
    })
    .select('id')
    .single();
  if (error) return { data: null, error: translateSupabaseError(error.message) };
  return { data: { id: String(data.id) }, error: null };
}

export async function updateExerciseSeries(
  seriesId: string,
  updates: {
    moduleCode?: TcfModuleCode;
    categoryId?: string | null;
    title?: string;
    description?: string | null;
    displayOrder?: number;
    status?: ContentStatus;
  }
): Promise<ServiceResult<boolean>> {
  const client = getSupabaseClient();
  if (!client) {
    return { data: null, error: PENDING_SUPABASE_MESSAGE, pendingIntegration: true };
  }
  let resolvedCategoryId = updates.categoryId;
  if (!resolvedCategoryId && updates.moduleCode) {
    const catMaps = await fetchCategoryMaps();
    resolvedCategoryId = catMaps.byCode.get(updates.moduleCode) || null;
  }

  const { error } = await client
    .from('exercise_series')
    .update({
      ...(resolvedCategoryId ? { category_id: resolvedCategoryId } : {}),
      ...(updates.title !== undefined ? { title: updates.title.trim() } : {}),
      ...(updates.description !== undefined
        ? { description: updates.description?.trim() || null }
        : {}),
      ...(updates.displayOrder !== undefined && updates.displayOrder > 0
        ? { display_order: updates.displayOrder }
        : {}),
      ...(updates.status ? { status: updates.status } : {}),
      updated_at: new Date().toISOString(),
    })
    .eq('id', seriesId);
  if (error) return { data: null, error: translateSupabaseError(error.message) };
  return { data: true, error: null };
}

export async function deleteExerciseSeries(seriesId: string): Promise<ServiceResult<boolean>> {
  const client = getSupabaseClient();
  if (!client) {
    return { data: null, error: PENDING_SUPABASE_MESSAGE, pendingIntegration: true };
  }
  const { error } = await client.from('exercise_series').delete().eq('id', seriesId);
  if (error) return { data: null, error: translateSupabaseError(error.message) };
  return { data: true, error: null };
}

export interface SaveExercisePayload {
  id?: string;
  seriesId: string | null;
  moduleCode: TcfModuleCode;
  taskNumber: 1 | 2 | 3 | null;
  title: string;
  instructions: string;
  methodology?: string | null;
  modelResponse?: string | null;
  status: ContentStatus;
  displayOrder?: number;
  durationSeconds: number | null;
  preparationSeconds: number | null;
  minWords: number | null;
  maxWords: number | null;
  audioUrl: string | null;
  documentUrl: string | null;
  imageUrl: string | null;
  videoUrl: string | null;
}

export async function createExercise(
  payload: SaveExercisePayload
): Promise<ServiceResult<{ id: string }>> {
  const client = getSupabaseClient();
  if (!client) {
    return { data: null, error: PENDING_SUPABASE_MESSAGE, pendingIntegration: true };
  }
  if (!payload.title.trim()) {
    return { data: null, error: 'Le titre de l’exercice est obligatoire.' };
  }

  const catMaps = await fetchCategoryMaps();
  const categoryId = catMaps.byCode.get(payload.moduleCode);
  if (!categoryId) {
    return { data: null, error: 'Catégorie d’épreuve introuvable dans exercise_categories.' };
  }

  const { data, error } = await client
    .from('exercises')
    .insert({
      series_id: payload.seriesId,
      category_id: categoryId,
      title: payload.title.trim(),
      description: payload.methodology?.trim() || null,
      exercise_type: defaultExerciseTypeForModule(payload.moduleCode),
      instructions: payload.instructions.trim() || null,
      duration_minutes:
        payload.durationSeconds !== null ? Math.max(1, Math.round(payload.durationSeconds / 60)) : null,
      display_order: payload.displayOrder && payload.displayOrder > 0 ? payload.displayOrder : 1,
      status: payload.status,
      updated_at: new Date().toISOString(),
    })
    .select('id')
    .single();
  if (error) return { data: null, error: translateSupabaseError(error.message) };

  const exerciseId = String(data.id);

  // Create real section record for EO / EE tasks when taskNumber is specified.
  if (payload.taskNumber) {
    const { error: sectionError } = await client.from('exercise_sections').insert({
      exercise_id: exerciseId,
      title: `Tâche ${payload.taskNumber}`,
      instructions: payload.instructions.trim() || null,
      section_type: payload.moduleCode === 'EO' ? 'oral_task' : 'written_task',
      display_order: payload.taskNumber,
      preparation_time_seconds: payload.preparationSeconds,
      response_time_seconds: payload.durationSeconds,
    });
    if (sectionError) {
      return {
        data: null,
        error: `Exercice créé, mais échec d’enregistrement de la section : ${translateSupabaseError(sectionError.message)}`,
      };
    }
  }

  // Attach any provided media paths into `exercise_media`.
  const mediaEntries = [
    payload.audioUrl?.trim() ? { path: payload.audioUrl.trim(), type: 'audio' as const } : null,
    payload.documentUrl?.trim() ? { path: payload.documentUrl.trim(), type: 'pdf' as const } : null,
    payload.imageUrl?.trim() ? { path: payload.imageUrl.trim(), type: 'image' as const } : null,
    payload.videoUrl?.trim() ? { path: payload.videoUrl.trim(), type: 'video' as const } : null,
  ].filter(Boolean) as Array<{ path: string; type: 'audio' | 'pdf' | 'image' | 'video' }>;

  if (mediaEntries.length > 0) {
    const { error: mediaError } = await client.from('exercise_media').insert(
      mediaEntries.map((m, idx) => ({
        exercise_id: exerciseId,
        file_name: extractFileName(m.path),
        storage_path: m.path,
        mime_type: inferMimeType(m.path, m.type),
        media_type: m.type === 'pdf' ? 'document' : m.type,
        display_order: idx + 1,
      }))
    );
    if (mediaError) {
      return {
        data: null,
        error: `Exercice créé, mais échec d’association du média : ${translateSupabaseError(mediaError.message)}`,
      };
    }
  }

  return { data: { id: exerciseId }, error: null };
}

export async function updateExercise(
  exerciseId: string,
  payload: Partial<SaveExercisePayload>
): Promise<ServiceResult<boolean>> {
  const client = getSupabaseClient();
  if (!client) {
    return { data: null, error: PENDING_SUPABASE_MESSAGE, pendingIntegration: true };
  }

  let categoryId: string | undefined;
  if (payload.moduleCode) {
    const catMaps = await fetchCategoryMaps();
    categoryId = catMaps.byCode.get(payload.moduleCode);
  }

  const { error } = await client
    .from('exercises')
    .update({
      ...(payload.seriesId !== undefined ? { series_id: payload.seriesId } : {}),
      ...(categoryId ? { category_id: categoryId } : {}),
      ...(payload.moduleCode ? { exercise_type: defaultExerciseTypeForModule(payload.moduleCode) } : {}),
      ...(payload.title !== undefined ? { title: payload.title.trim() } : {}),
      ...(payload.instructions !== undefined ? { instructions: payload.instructions.trim() || null } : {}),
      ...(payload.methodology !== undefined ? { description: payload.methodology?.trim() || null } : {}),
      ...(payload.displayOrder !== undefined && payload.displayOrder > 0
        ? { display_order: payload.displayOrder }
        : {}),
      ...(payload.status ? { status: payload.status } : {}),
      ...(payload.durationSeconds !== undefined
        ? {
            duration_minutes:
              payload.durationSeconds !== null
                ? Math.max(1, Math.round(payload.durationSeconds / 60))
                : null,
          }
        : {}),
      updated_at: new Date().toISOString(),
    })
    .eq('id', exerciseId);
  if (error) return { data: null, error: translateSupabaseError(error.message) };
  return { data: true, error: null };
}

export async function deleteExercise(exerciseId: string): Promise<ServiceResult<boolean>> {
  const client = getSupabaseClient();
  if (!client) {
    return { data: null, error: PENDING_SUPABASE_MESSAGE, pendingIntegration: true };
  }
  const { error } = await client.from('exercises').delete().eq('id', exerciseId);
  if (error) return { data: null, error: translateSupabaseError(error.message) };
  return { data: true, error: null };
}

export async function createExerciseQuestion(payload: {
  exerciseId: string;
  sortOrder: number;
  prompt: string;
  questionType?: 'multiple_choice' | 'open_ended';
  instructions?: string | null;
  options?: Array<{ label: 'A' | 'B' | 'C' | 'D'; text: string }>;
  correctOptionKey?: 'A' | 'B' | 'C' | 'D';
  audioUrl?: string | null;
  imageUrl?: string | null;
  documentUrl?: string | null;
  points?: number | null;
}): Promise<ServiceResult<{ id: string }>> {
  const client = getSupabaseClient();
  if (!client) {
    return { data: null, error: PENDING_SUPABASE_MESSAGE, pendingIntegration: true };
  }
  if (!payload.exerciseId || !payload.prompt.trim()) {
    return { data: null, error: 'L’exercice et l’énoncé de la question sont obligatoires.' };
  }

  const qType = payload.questionType ?? 'multiple_choice';

  const { data: qData, error: qError } = await client
    .from('exercise_questions')
    .insert({
      exercise_id: payload.exerciseId,
      question_text: payload.prompt.trim(),
      question_type: qType,
      instructions: payload.instructions?.trim() || null,
      points: payload.points ?? 1,
      display_order: payload.sortOrder > 0 ? payload.sortOrder : 1,
      updated_at: new Date().toISOString(),
    })
    .select('id')
    .single();
  if (qError) return { data: null, error: translateSupabaseError(qError.message) };

  const questionId = String(qData.id);

  // Only create options and answer keys for multiple-choice questions (CO / CE).
  if (qType === 'multiple_choice' && payload.options && payload.options.length > 0) {
    const { data: optRows, error: optErr } = await client
      .from('question_options')
      .insert(
        payload.options.map((opt, idx) => ({
          question_id: questionId,
          option_text: opt.text.trim(),
          display_order: idx + 1,
        }))
      )
      .select('id, display_order');
    if (optErr) return { data: null, error: translateSupabaseError(optErr.message) };

    if (payload.correctOptionKey) {
      const correctOrder = { A: 1, B: 2, C: 3, D: 4 }[payload.correctOptionKey];
      const correctOptionRow = (optRows ?? []).find((r) => Number(r.display_order) === correctOrder);
      if (correctOptionRow) {
        const { error: keyErr } = await client.from('question_option_keys').insert({
          option_id: String(correctOptionRow.id),
        });
        if (keyErr) return { data: null, error: translateSupabaseError(keyErr.message) };
      }
    }
  }

  // Attach optional per-question media in `exercise_media`.
  const mediaEntries = [
    payload.audioUrl?.trim() ? { path: payload.audioUrl.trim(), type: 'audio' as const } : null,
    payload.imageUrl?.trim() ? { path: payload.imageUrl.trim(), type: 'image' as const } : null,
    payload.documentUrl?.trim() ? { path: payload.documentUrl.trim(), type: 'pdf' as const } : null,
  ].filter(Boolean) as Array<{ path: string; type: 'audio' | 'image' | 'pdf' }>;

  if (mediaEntries.length > 0) {
    const { error: mediaError } = await client.from('exercise_media').insert(
      mediaEntries.map((m, idx) => ({
        exercise_id: payload.exerciseId,
        question_id: questionId,
        file_name: extractFileName(m.path),
        storage_path: m.path,
        mime_type: inferMimeType(m.path, m.type),
        media_type: m.type === 'pdf' ? 'document' : m.type,
        display_order: idx + 1,
      }))
    );
    if (mediaError) {
      return {
        data: null,
        error: `Question créée, mais échec d’association du média : ${translateSupabaseError(mediaError.message)}`,
      };
    }
  }

  return { data: { id: questionId }, error: null };
}

export async function updateExerciseQuestion(
  questionId: string,
  updates: {
    prompt?: string;
    instructions?: string | null;
    sortOrder?: number;
    points?: number;
  }
): Promise<ServiceResult<boolean>> {
  const client = getSupabaseClient();
  if (!client) {
    return { data: null, error: PENDING_SUPABASE_MESSAGE, pendingIntegration: true };
  }
  const { error } = await client
    .from('exercise_questions')
    .update({
      ...(updates.prompt !== undefined ? { question_text: updates.prompt.trim() } : {}),
      ...(updates.instructions !== undefined
        ? { instructions: updates.instructions?.trim() || null }
        : {}),
      ...(updates.sortOrder !== undefined && updates.sortOrder > 0
        ? { display_order: updates.sortOrder }
        : {}),
      ...(updates.points !== undefined ? { points: updates.points } : {}),
      updated_at: new Date().toISOString(),
    })
    .eq('id', questionId);
  if (error) return { data: null, error: translateSupabaseError(error.message) };
  return { data: true, error: null };
}

export async function deleteExerciseQuestion(questionId: string): Promise<ServiceResult<boolean>> {
  const client = getSupabaseClient();
  if (!client) {
    return { data: null, error: PENDING_SUPABASE_MESSAGE, pendingIntegration: true };
  }
  const { error } = await client.from('exercise_questions').delete().eq('id', questionId);
  if (error) return { data: null, error: translateSupabaseError(error.message) };
  return { data: true, error: null };
}

export async function saveCorrectionRecord(payload: {
  id?: string;
  exerciseId: string;
  title: string;
  body: string;
  modelResponse?: string | null;
  answerKey?: Record<string, string> | null;
  status?: ContentStatus;
  correctionType?: string;
  mediaPath?: string | null;
}): Promise<ServiceResult<{ id: string }>> {
  const client = getSupabaseClient();
  if (!client) {
    return { data: null, error: PENDING_SUPABASE_MESSAGE, pendingIntegration: true };
  }
  if (!payload.exerciseId || !payload.title.trim()) {
    return { data: null, error: 'L’exercice associé et le titre de la correction sont obligatoires.' };
  }

  const explanationText = [payload.body.trim(), payload.modelResponse?.trim()]
    .filter(Boolean)
    .join('\n\n---\n\n');

  const rowPayload = {
    exercise_id: payload.exerciseId,
    title: payload.title.trim(),
    general_explanation: explanationText || null,
    correction_type:
      payload.correctionType || (payload.answerKey ? 'answer_key' : 'model_response'),
    status: payload.status ?? 'draft',
    updated_at: new Date().toISOString(),
  };

  let correctionId = payload.id ?? '';
  if (payload.id) {
    const { error } = await client.from('corrections').update(rowPayload).eq('id', payload.id);
    if (error) return { data: null, error: translateSupabaseError(error.message) };
  } else {
    const { data, error } = await client
      .from('corrections')
      .insert(rowPayload)
      .select('id')
      .single();
    if (error) return { data: null, error: translateSupabaseError(error.message) };
    correctionId = String(data.id);
  }

  if (payload.mediaPath?.trim() && correctionId) {
    const mPath = payload.mediaPath.trim();
    const mType = inferMediaType(mPath);
    const { error: mediaError } = await client.from('correction_media').insert({
      correction_id: correctionId,
      file_name: extractFileName(mPath),
      storage_path: mPath,
      mime_type: inferMimeType(mPath, mType),
      media_type: mType === 'pdf' ? 'document' : mType,
      display_order: 1,
    });
    if (mediaError) {
      return {
        data: null,
        error: `Correction enregistrée, mais échec d’association du média : ${translateSupabaseError(mediaError.message)}`,
      };
    }
  }

  return { data: { id: correctionId }, error: null };
}

export async function deleteCorrectionRecord(correctionId: string): Promise<ServiceResult<boolean>> {
  const client = getSupabaseClient();
  if (!client) {
    return { data: null, error: PENDING_SUPABASE_MESSAGE, pendingIntegration: true };
  }
  const { error } = await client.from('corrections').delete().eq('id', correctionId);
  if (error) return { data: null, error: translateSupabaseError(error.message) };
  return { data: true, error: null };
}
