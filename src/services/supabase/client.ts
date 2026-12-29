import { createClient, SupabaseClient } from '@supabase/supabase-js';

let supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() || '';
let supabasePublishableKey =
  (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined)?.trim() || '';

function isValidSupabaseUrl(value: string): boolean {
  if (!value) return false;
  try {
    const parsed = new URL(value);
    return (
      parsed.protocol === 'https:' ||
      parsed.hostname === 'localhost' ||
      parsed.hostname === '127.0.0.1'
    );
  } catch {
    return false;
  }
}

function isSecretKeyFormat(key: string): boolean {
  if (!key) return false;
  const lowered = key.toLowerCase();
  if (lowered.startsWith('sb_secret_') || lowered.includes('service_role')) {
    return true;
  }
  const parts = key.split('.');
  if (parts.length === 3) {
    try {
      const payload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')));
      return payload?.role === 'service_role';
    } catch {
      return false;
    }
  }
  return false;
}

function buildPendingMessage(url: string, key: string): string {
  if (isSecretKeyFormat(key)) {
    return 'Configuration refusée par sécurité : utilisez uniquement la clé publique (Publishable Key), jamais une clé secrète ou service_role.';
  }
  if (url && !isValidSupabaseUrl(url)) {
    return 'URL Supabase invalide. Vérifiez que VITE_SUPABASE_URL commence par https://.';
  }
  return 'Connexion à la base de données en attente de configuration. Renseignez les paramètres du projet TCF Canada Pro (ooaaprqrglvloucnnwrp) pour activer cette fonctionnalité.';
}

let hasValidUrl = isValidSupabaseUrl(supabaseUrl);
let hasForbiddenSecretKey = isSecretKeyFormat(supabasePublishableKey);
let hasValidPublishableKey = Boolean(supabasePublishableKey) && !hasForbiddenSecretKey;

export let isSupabaseConfigured = hasValidUrl && hasValidPublishableKey;
export let PENDING_SUPABASE_MESSAGE = buildPendingMessage(supabaseUrl, supabasePublishableKey);

export const supabaseClientStatus = {
  configured: isSupabaseConfigured,
  projectRef: 'ooaaprqrglvloucnnwrp',
  region: 'Paris',
  hasUrl: Boolean(supabaseUrl),
  hasValidUrl,
  hasPublishableKey: Boolean(supabasePublishableKey),
  hasForbiddenSecretKey,
};

let cachedClient: SupabaseClient | null = null;
let initPromise: Promise<boolean> | null = null;

function applyConfig(nextUrl: string, nextKey: string): boolean {
  supabaseUrl = nextUrl.trim();
  supabasePublishableKey = nextKey.trim();
  hasValidUrl = isValidSupabaseUrl(supabaseUrl);
  hasForbiddenSecretKey = isSecretKeyFormat(supabasePublishableKey);
  hasValidPublishableKey = Boolean(supabasePublishableKey) && !hasForbiddenSecretKey;
  isSupabaseConfigured = hasValidUrl && hasValidPublishableKey;
  PENDING_SUPABASE_MESSAGE = buildPendingMessage(supabaseUrl, supabasePublishableKey);

  supabaseClientStatus.configured = isSupabaseConfigured;
  supabaseClientStatus.hasUrl = Boolean(supabaseUrl);
  supabaseClientStatus.hasValidUrl = hasValidUrl;
  supabaseClientStatus.hasPublishableKey = Boolean(supabasePublishableKey);
  supabaseClientStatus.hasForbiddenSecretKey = hasForbiddenSecretKey;

  if (isSupabaseConfigured && !cachedClient) {
    cachedClient = createClient(supabaseUrl, supabasePublishableKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  }
  return isSupabaseConfigured;
}

/**
 * Loads public Supabase configuration (Project URL + Publishable Key ONLY)
 * from the Node.js/Express server endpoint `/api/config/public` when not
 * already injected into Vite's `import.meta.env`.
 * Guarantees a single singleton browser client and never accepts a secret key.
 */
export async function initSupabaseConfig(): Promise<boolean> {
  if (isSupabaseConfigured) {
    return true;
  }
  if (initPromise) {
    return initPromise;
  }

  initPromise = (async () => {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 6000);
    try {
      const response = await fetch('/api/config/public', {
        method: 'GET',
        headers: { Accept: 'application/json' },
        cache: 'no-store',
        signal: controller.signal,
      });
      window.clearTimeout(timeout);
      if (!response.ok) {
        return false;
      }
      const data = (await response.json()) as {
        configured?: boolean;
        supabaseUrl?: string | null;
        supabasePublishableKey?: string | null;
      };
      if (data.configured && data.supabaseUrl && data.supabasePublishableKey) {
        return applyConfig(data.supabaseUrl, data.supabasePublishableKey);
      }
      return false;
    } catch {
      window.clearTimeout(timeout);
      return false;
    }
  })();

  return initPromise;
}

/**
 * Returns the singleton Supabase browser client using only the public
 * Project URL and Publishable Key. Refuses to initialize if a secret/service_role
 * key is detected or if credentials are missing/invalid.
 */
export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured) {
    return null;
  }
  if (!cachedClient) {
    cachedClient = createClient(supabaseUrl, supabasePublishableKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  }
  return cachedClient;
}
