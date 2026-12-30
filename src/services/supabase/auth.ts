import type { Session, User } from '@supabase/supabase-js';
import { getSupabaseClient, PENDING_SUPABASE_MESSAGE } from './client';
import { translateSupabaseError } from './errors';
import { buildDeviceDescriptor } from '../../utils/device';
import type { ServiceResult, UserProfile, UserRole } from '../../types';

export type DeviceVerificationState = 'verified' | 'rejected' | 'error';

export interface DeviceRegistrationOutcome {
  state: DeviceVerificationState;
  message: string | null;
}

export async function getCurrentSession(): Promise<Session | null> {
  const client = getSupabaseClient();
  if (!client) return null;
  const { data } = await client.auth.getSession();
  return data.session ?? null;
}

/**
 * Fetches assigned roles strictly from the existing `user_roles` table.
 * Candidates can never assign or elevate their own roles from the client.
 */
export async function fetchUserRoles(userId: string): Promise<ServiceResult<UserRole[]>> {
  const client = getSupabaseClient();
  if (!client) {
    return { data: [], error: PENDING_SUPABASE_MESSAGE, pendingIntegration: true };
  }

  const { data, error } = await client
    .from('user_roles')
    .select('role')
    .eq('user_id', userId);

  if (error) {
    return { data: null, error: translateSupabaseError(error.message) };
  }

  const validRoles: UserRole[] = [];
  for (const row of data ?? []) {
    if (row.role === 'super_admin' || row.role === 'admin' || row.role === 'candidate') {
      if (!validRoles.includes(row.role)) {
        validRoles.push(row.role);
      }
    }
  }

  return { data: validRoles, error: null };
}

export function resolvePrimaryRole(roles: UserRole[]): UserRole {
  if (roles.includes('super_admin')) return 'super_admin';
  if (roles.includes('admin')) return 'admin';
  return 'candidate';
}

export async function signInWithEmail(
  email: string,
  password: string
): Promise<ServiceResult<{ user: User; session: Session; device: DeviceRegistrationOutcome }>> {
  const client = getSupabaseClient();
  if (!client) {
    return { data: null, error: PENDING_SUPABASE_MESSAGE, pendingIntegration: true };
  }

  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error || !data.user || !data.session) {
    return {
      data: null,
      error: translateSupabaseError(
        error?.message,
        'Impossible de vous connecter avec ces identifiants.'
      ),
    };
  }

  // Enforce server-side device limit immediately after every successful login.
  const deviceResult = await registerCurrentDevice();
  const deviceOutcome: DeviceRegistrationOutcome = deviceResult.data ?? {
    state: 'error',
    message:
      deviceResult.error ||
      'Impossible de vérifier cet appareil auprès du serveur. L’accès est suspendu jusqu’à vérification.',
  };

  if (deviceOutcome.state !== 'verified') {
    // Do not silently bypass device limit or RPC errors — revoke local session.
    await client.auth.signOut();
    return {
      data: null,
      error: deviceOutcome.message || 'La vérification de l’appareil a échoué.',
    };
  }

  return {
    data: {
      user: data.user,
      session: data.session,
      device: deviceOutcome,
    },
    error: null,
  };
}

export async function signUpWithEmail(payload: {
  email: string;
  password: string;
  fullName: string;
}): Promise<ServiceResult<{ user: User | null; requiresEmailConfirmation: boolean }>> {
  const client = getSupabaseClient();
  if (!client) {
    return { data: null, error: PENDING_SUPABASE_MESSAGE, pendingIntegration: true };
  }

  // Never pass administrative role metadata on registration.
  const { data, error } = await client.auth.signUp({
    email: payload.email,
    password: payload.password,
    options: {
      data: {
        full_name: payload.fullName.trim(),
      },
      emailRedirectTo: `${window.location.origin}/login`,
    },
  });

  if (error) {
    return { data: null, error: translateSupabaseError(error.message) };
  }

  return {
    data: {
      user: data.user,
      requiresEmailConfirmation: !data.session,
    },
    error: null,
  };
}

export async function resendConfirmationEmail(email: string): Promise<ServiceResult<boolean>> {
  const client = getSupabaseClient();
  if (!client) {
    return { data: null, error: PENDING_SUPABASE_MESSAGE, pendingIntegration: true };
  }
  const { error } = await client.auth.resend({
    type: 'signup',
    email: email.trim(),
    options: {
      emailRedirectTo: `${window.location.origin}/login`,
    },
  });
  if (error) {
    return { data: null, error: translateSupabaseError(error.message) };
  }
  return { data: true, error: null };
}

export async function signOutCurrentUser(): Promise<ServiceResult<boolean>> {
  const client = getSupabaseClient();
  if (!client) {
    return { data: null, error: PENDING_SUPABASE_MESSAGE, pendingIntegration: true };
  }
  const { error } = await client.auth.signOut();
  if (error) {
    return { data: null, error: translateSupabaseError(error.message) };
  }
  return { data: true, error: null };
}

export async function sendPasswordReset(email: string): Promise<ServiceResult<boolean>> {
  const client = getSupabaseClient();
  if (!client) {
    return { data: null, error: PENDING_SUPABASE_MESSAGE, pendingIntegration: true };
  }
  const { error } = await client.auth.resetPasswordForEmail(email, {
    redirectTo: `${window.location.origin}/reset-password`,
  });
  if (error) {
    return { data: null, error: translateSupabaseError(error.message) };
  }
  return { data: true, error: null };
}

export async function updateUserPassword(newPassword: string): Promise<ServiceResult<boolean>> {
  const client = getSupabaseClient();
  if (!client) {
    return { data: null, error: PENDING_SUPABASE_MESSAGE, pendingIntegration: true };
  }
  const { error } = await client.auth.updateUser({ password: newPassword });
  if (error) {
    return { data: null, error: translateSupabaseError(error.message) };
  }
  return { data: true, error: null };
}

function inferDeviceType(userAgent: string): 'mobile' | 'tablet' | 'desktop' {
  if (/iPad|Tablet/i.test(userAgent)) return 'tablet';
  if (/Mobi|Android|iPhone|iPod/i.test(userAgent)) return 'mobile';
  return 'desktop';
}

/**
 * Invokes the existing Supabase PostgreSQL server function `register_device`
 * with its confirmed signature:
 *   register_device(p_device_identifier text, p_device_name text, p_device_type text) -> uuid
 * Handles acceptance, explicit rejection (2-device limit), and network/server errors.
 */
export async function registerCurrentDevice(): Promise<ServiceResult<DeviceRegistrationOutcome>> {
  const client = getSupabaseClient();
  if (!client) {
    return { data: null, error: PENDING_SUPABASE_MESSAGE, pendingIntegration: true };
  }

  try {
    const descriptor = await buildDeviceDescriptor();
    const { data, error } = await client.rpc('register_device', {
      p_device_identifier: descriptor.fingerprint,
      p_device_name: descriptor.label,
      p_device_type: inferDeviceType(descriptor.userAgent),
    });

    if (error) {
      const lowered = error.message.toLowerCase();
      const isPolicyRejection =
        lowered.includes('limit') ||
        lowered.includes('maximum') ||
        lowered.includes('max') ||
        lowered.includes('device') ||
        lowered.includes('rejected') ||
        lowered.includes('denied');

      const translated = translateSupabaseError(
        error.message,
        isPolicyRejection
          ? 'Limite d’appareils atteinte. Un maximum de deux appareils actifs est autorisé par compte.'
          : 'Impossible de vérifier cet appareil auprès du serveur.'
      );
      return {
        data: {
          state: isPolicyRejection ? 'rejected' : 'error',
          message: translated,
        },
        error: translated,
      };
    }

    // Handle boolean or structured JSON rejection responses if returned by RPC.
    if (data === false) {
      return {
        data: {
          state: 'rejected',
          message:
            'Limite d’appareils atteinte. Un maximum de deux appareils actifs est autorisé par compte.',
        },
        error: 'Limite d’appareils atteinte.',
      };
    }

    if (
      data &&
      typeof data === 'object' &&
      'allowed' in data &&
      (data as { allowed: unknown }).allowed === false
    ) {
      const msg =
        'message' in data && typeof (data as { message: unknown }).message === 'string'
          ? (data as { message: string }).message
          : 'Cet appareil a été refusé par la politique de sécurité (maximum 2 appareils actifs).';
      return {
        data: { state: 'rejected', message: msg },
        error: msg,
      };
    }

    return {
      data: { state: 'verified', message: null },
      error: null,
    };
  } catch (err) {
    const message =
      err instanceof Error
        ? `Erreur réseau ou serveur lors de la vérification de l’appareil : ${err.message}`
        : 'Erreur réseau ou serveur lors de la vérification de l’appareil.';
    return {
      data: { state: 'error', message },
      error: message,
    };
  }
}

/**
 * Invokes `revoke_device(p_device uuid) -> void` on Supabase.
 */
export async function revokeDeviceRpc(deviceId: string): Promise<ServiceResult<boolean>> {
  const client = getSupabaseClient();
  if (!client) {
    return { data: null, error: PENDING_SUPABASE_MESSAGE, pendingIntegration: true };
  }
  const { error } = await client.rpc('revoke_device', {
    p_device: deviceId,
  });
  if (error) {
    return { data: null, error: translateSupabaseError(error.message) };
  }
  return { data: true, error: null };
}

export async function fetchUserProfile(userId: string): Promise<ServiceResult<UserProfile>> {
  const client = getSupabaseClient();
  if (!client) {
    return { data: null, error: PENDING_SUPABASE_MESSAGE, pendingIntegration: true };
  }

  const [profileQuery, rolesResult] = await Promise.all([
    client
      .from('profiles')
      .select('id, email, full_name, phone, account_status, created_at')
      .eq('id', userId)
      .maybeSingle(),
    fetchUserRoles(userId),
  ]);

  if (profileQuery.error) {
    return { data: null, error: translateSupabaseError(profileQuery.error.message) };
  }
  if (!profileQuery.data) {
    return { data: null, error: 'Profil utilisateur introuvable.' };
  }

  const role = resolvePrimaryRole(rolesResult.data ?? []);

  return {
    data: {
      id: String(profileQuery.data.id),
      email: String(profileQuery.data.email || ''),
      fullName: profileQuery.data.full_name ? String(profileQuery.data.full_name) : null,
      phone: profileQuery.data.phone ? String(profileQuery.data.phone) : null,
      targetNclc: null,
      accountStatus: profileQuery.data.account_status
        ? String(profileQuery.data.account_status)
        : null,
      role,
      createdAt: String(profileQuery.data.created_at || ''),
    },
    error: null,
  };
}
