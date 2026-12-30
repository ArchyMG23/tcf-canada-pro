import type { ServerConfigStatus, ServiceResult, SubscriptionPlanCode } from '../../types';

export async function fetchServerConfigStatus(): Promise<ServiceResult<ServerConfigStatus>> {
  try {
    const response = await fetch('/api/config/status', {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) {
      return { data: null, error: `Le serveur a répondu avec le statut ${response.status}.` };
    }
    const payload = (await response.json()) as ServerConfigStatus;
    return { data: payload, error: null };
  } catch {
    return { data: null, error: 'Impossible de joindre le service de configuration du serveur.' };
  }
}

export async function requestSubscriptionCheckout(
  planCode: SubscriptionPlanCode,
  accessToken: string | null
): Promise<ServiceResult<{ checkoutUrl?: string; status?: string }>> {
  if (!accessToken) {
    return {
      data: null,
      error: 'Veuillez vous connecter à votre compte candidat avant de démarrer un paiement.',
      pendingIntegration: true,
    };
  }

  try {
    const response = await fetch('/api/payments/initiate', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ planCode }),
    });
    const body = (await response.json()) as {
      error?: string;
      status?: string;
      checkoutUrl?: string;
    };

    if (!response.ok) {
      return {
        data: null,
        error: body.error || 'Le paiement en ligne n’a pas pu être initialisé.',
        pendingIntegration: body.status === 'pending_integration',
      };
    }

    return {
      data: { checkoutUrl: body.checkoutUrl, status: body.status },
      error: null,
    };
  } catch {
    return { data: null, error: 'Erreur réseau lors de la connexion au service de paiement.' };
  }
}

async function callSuperAdminPost<T>(
  endpoint: string,
  accessToken: string | null,
  body: Record<string, unknown>
): Promise<ServiceResult<T>> {
  if (!accessToken) {
    return { data: null, error: 'Session expirée ou non authentifiée.' };
  }
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify(body),
    });
    const payload = (await response.json().catch(() => ({}))) as T & { error?: string };
    if (!response.ok) {
      return {
        data: null,
        error: payload.error || `Erreur serveur (${response.status}).`,
      };
    }
    return { data: payload, error: null };
  } catch {
    return { data: null, error: 'Impossible de joindre le serveur pour cette opération.' };
  }
}

export function createOrPromoteAdminApi(
  accessToken: string | null,
  payload: { email: string; fullName?: string; password?: string; role: 'admin' | 'super_admin' }
) {
  return callSuperAdminPost<{ ok: boolean; userId: string; role: string; createdNewUser: boolean }>(
    '/api/super-admin/admins/create',
    accessToken,
    payload
  );
}

export function updateRoleApi(
  accessToken: string | null,
  payload: { targetUserId: string; role: 'admin' | 'super_admin'; operation: 'grant' | 'revoke' }
) {
  return callSuperAdminPost<{ ok: boolean }>(
    '/api/super-admin/roles/update',
    accessToken,
    payload
  );
}

export function updateAccountStatusSuperAdminApi(
  accessToken: string | null,
  payload: {
    targetUserId: string;
    accountStatus: 'active' | 'restricted' | 'suspended';
    reason?: string;
  }
) {
  return callSuperAdminPost<{ ok: boolean }>(
    '/api/super-admin/accounts/status',
    accessToken,
    payload
  );
}

export function revokeDeviceSuperAdminApi(accessToken: string | null, deviceId: string) {
  return callSuperAdminPost<{ ok: boolean }>(
    '/api/super-admin/devices/revoke',
    accessToken,
    { deviceId }
  );
}

export function updateSubscriptionPlanApi(
  accessToken: string | null,
  payload: {
    planId: string;
    price: number;
    durationDays: number;
    description?: string | null;
    isActive: boolean;
  }
) {
  return callSuperAdminPost<{ ok: boolean }>(
    '/api/super-admin/plans/update',
    accessToken,
    payload
  );
}

export function manageSubscriptionApi(
  accessToken: string | null,
  payload: {
    subscriptionId: string;
    action: 'extend' | 'cancel' | 'expire';
    extendDays?: number;
    reason?: string;
  }
) {
  return callSuperAdminPost<{ ok: boolean }>(
    '/api/super-admin/subscriptions/manage',
    accessToken,
    payload
  );
}
