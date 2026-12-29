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
