/**
 * Traduit les erreurs techniques Supabase (Auth, PostgREST, Storage, réseau)
 * en messages compréhensibles en français pour l’interface utilisateur.
 * N’expose jamais de jetons, clés ou traces internes.
 */
export function translateSupabaseError(rawMessage?: string | null, fallback?: string): string {
  const defaultMsg =
    fallback || 'Une erreur technique est survenue. Veuillez réessayer dans un instant.';

  if (!rawMessage || !rawMessage.trim()) {
    return defaultMsg;
  }

  const msg = rawMessage.trim();
  const lowered = msg.toLowerCase();

  // Réseau / configuration
  if (lowered.includes('failed to fetch') || lowered.includes('networkerror') || lowered.includes('load failed')) {
    return 'Connexion au serveur impossible. Vérifiez votre connexion Internet et réessayez.';
  }
  if (lowered.includes('en attente de configuration') || lowered.includes('not configured')) {
    return 'Connexion à la base de données en attente de configuration. Renseignez VITE_SUPABASE_URL et VITE_SUPABASE_PUBLISHABLE_KEY.';
  }

  // Authentification
  if (lowered.includes('invalid login credentials') || lowered.includes('invalid credentials')) {
    return 'Adresse e-mail ou mot de passe incorrect.';
  }
  if (lowered.includes('email not confirmed')) {
    return 'Votre adresse e-mail n’est pas encore confirmée. Consultez votre boîte de réception.';
  }
  if (lowered.includes('user already registered') || lowered.includes('already been registered')) {
    return 'Un compte existe déjà avec cette adresse e-mail.';
  }
  if (lowered.includes('password should be at least') || lowered.includes('weak password')) {
    return 'Le mot de passe choisi est trop faible. Utilisez au moins 8 caractères.';
  }
  if (lowered.includes('rate limit') || lowered.includes('too many requests')) {
    return 'Trop de tentatives récentes. Patientez quelques instants avant de réessayer.';
  }
  if (lowered.includes('jwt expired') || lowered.includes('token is expired') || lowered.includes('session not found')) {
    return 'Votre session a expiré. Veuillez vous reconnecter.';
  }
  if (lowered.includes('auth session missing')) {
    return 'Aucune session active détectée. Veuillez vous connecter ou rouvrir le lien reçu par e-mail.';
  }
  if (lowered.includes('same password') || lowered.includes('new password should be different')) {
    return 'Le nouveau mot de passe doit être différent de l’ancien.';
  }

  // RLS / Autorisations / Rôles
  if (
    lowered.includes('row-level security') ||
    lowered.includes('violates row-level security') ||
    lowered.includes('permission denied') ||
    lowered.includes('not authorized') ||
    lowered.includes('insufficient_privilege')
  ) {
    return 'Accès refusé par la politique de sécurité. Vous n’avez pas les droits requis pour cette action.';
  }

  // Limite d’appareils
  if (
    lowered.includes('device limit') ||
    lowered.includes('maximum') && lowered.includes('device') ||
    lowered.includes('max_devices')
  ) {
    return 'Limite d’appareils atteinte. Un maximum de deux appareils actifs est autorisé par compte.';
  }

  // Schéma / Base de données
  if (lowered.includes('duplicate key value') || lowered.includes('already exists')) {
    return 'Cet enregistrement existe déjà.';
  }
  if (lowered.includes('foreign key constraint')) {
    return 'Impossible d’effectuer cette opération car cet élément est lié à d’autres données.';
  }
  if (lowered.includes('could not find the function') || lowered.includes('function') && lowered.includes('does not exist')) {
    return 'La fonction serveur demandée est introuvable ou sa signature ne correspond pas au schéma déployé.';
  }
  if (lowered.includes('does not exist') && (lowered.includes('relation') || lowered.includes('column') || lowered.includes('table'))) {
    return 'Incompatibilité détectée avec le schéma de la base de données. Une inspection du schéma réel est requise.';
  }

  // Storage
  if (lowered.includes('bucket not found')) {
    return 'L’espace de stockage privé demandé est introuvable.';
  }
  if (lowered.includes('object not found') || lowered.includes('not found')) {
    return 'La ressource demandée est introuvable ou inaccessible.';
  }
  if (lowered.includes('payload too large') || lowered.includes('exceeded the maximum allowed size')) {
    return 'Le fichier dépasse la taille maximale autorisée.';
  }
  if (lowered.includes('mime type') && lowered.includes('not supported')) {
    return 'Ce format de fichier n’est pas autorisé dans cet espace de stockage.';
  }

  // Si le message est déjà rédigé en français, le conserver tel quel.
  if (/[éèêëàâäùûüôöîïç’]/.test(msg)) {
    return msg;
  }

  return defaultMsg;
}
