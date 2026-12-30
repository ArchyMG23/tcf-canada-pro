import 'dotenv/config';
import express, { Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { createServer as createViteServer } from 'vite';

const PORT = Number(process.env.PORT) || 3000;
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

// Exact four private buckets configured in Supabase project `ooaaprqrglvloucnnwrp`.
const ALLOWED_STORAGE_BUCKETS = new Set([
  'exercise-media',
  'correction-media',
  'oral-recordings',
  'student-uploads',
]);

function isValidSupabaseUrl(value: string): boolean {
  if (!value) return false;
  try {
    const parsed = new URL(value);
    if (parsed.protocol === 'https:') return true;
    return (
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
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
      const payload = JSON.parse(
        Buffer.from(parts[1].replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8')
      );
      return payload?.role === 'service_role';
    } catch {
      return false;
    }
  }
  return false;
}

function getServerSupabaseConfig() {
  const viteUrl = (process.env.VITE_SUPABASE_URL || '').trim();
  const vitePublishableKey = (process.env.VITE_SUPABASE_PUBLISHABLE_KEY || '').trim();
  const url = viteUrl || (process.env.SUPABASE_URL || '').trim();
  const publishableKey =
    vitePublishableKey || (process.env.SUPABASE_PUBLISHABLE_KEY || '').trim();
  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  return {
    viteUrl,
    vitePublishableKey,
    url,
    publishableKey,
    serviceRoleKey,
  };
}

function getServiceClient(): SupabaseClient | null {
  const { url, serviceRoleKey } = getServerSupabaseConfig();
  if (!url || !serviceRoleKey) {
    return null;
  }
  return createClient(url, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return null;
  }
  const token = header.slice('Bearer '.length).trim();
  return token.length > 0 ? token : null;
}

const BLOCKED_UPLOAD_EXTENSIONS = new Set([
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
  const segments = objectPath.split('/');
  return segments.every((seg) => seg.length > 0 && seg !== '.' && seg !== '..');
}

function isAllowedUploadPath(objectPath: string): boolean {
  const lower = objectPath.toLowerCase();
  const dotIdx = lower.lastIndexOf('.');
  if (dotIdx === -1) return true;
  const ext = lower.slice(dotIdx);
  return !BLOCKED_UPLOAD_EXTENSIONS.has(ext);
}

async function verifyAuthenticatedUser(req: Request) {
  const client = getServiceClient();
  if (!client) {
    return { status: 503 as const, error: 'La configuration serveur n’est pas encore finalisée.' };
  }
  const token = extractBearerToken(req);
  if (!token) {
    return { status: 401 as const, error: 'Authentification requise.' };
  }
  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user) {
    return { status: 401 as const, error: 'Session invalide ou expirée.' };
  }
  return { status: 200 as const, user: data.user, client };
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), geolocation=(), microphone=(self)');
    next();
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      service: 'tcf-canada-pro',
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/config/status', (_req: Request, res: Response) => {
    const { viteUrl, vitePublishableKey, url, publishableKey, serviceRoleKey } =
      getServerSupabaseConfig();
    const hasValidUrl = isValidSupabaseUrl(url);
    const hasForbiddenSecretKey = isSecretKeyFormat(publishableKey);
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      supabaseProjectRef: 'ooaaprqrglvloucnnwrp',
      supabaseRegion: 'Paris',
      hasViteSupabaseUrl: Boolean(viteUrl),
      hasViteSupabasePublishableKey: Boolean(vitePublishableKey),
      hasValidUrl,
      hasForbiddenSecretKey,
      clientConfigured: hasValidUrl && Boolean(publishableKey) && !hasForbiddenSecretKey,
      serverAdminConfigured: Boolean(url && serviceRoleKey),
      paymentProviderConfigured: false,
    });
  });

  // Public browser configuration endpoint: exposes ONLY the Supabase Project URL
  // and Publishable Key. Refuses to return any secret / service_role key or other env vars.
  app.get('/api/config/public', (_req: Request, res: Response) => {
    const { url, publishableKey } = getServerSupabaseConfig();
    res.setHeader('Cache-Control', 'no-store');

    const validUrl = isValidSupabaseUrl(url);
    const forbiddenKey = isSecretKeyFormat(publishableKey);

    if (forbiddenKey) {
      res.status(500).json({
        configured: false,
        supabaseUrl: null,
        supabasePublishableKey: null,
        projectRef: 'ooaaprqrglvloucnnwrp',
        region: 'Paris',
        reason: 'forbidden_secret_key',
      });
      return;
    }

    if (!validUrl || !publishableKey) {
      res.json({
        configured: false,
        supabaseUrl: null,
        supabasePublishableKey: null,
        projectRef: 'ooaaprqrglvloucnnwrp',
        region: 'Paris',
        reason: !url ? 'missing_url' : !validUrl ? 'invalid_url' : 'missing_publishable_key',
      });
      return;
    }

    res.json({
      configured: true,
      supabaseUrl: url,
      supabasePublishableKey: publishableKey,
      projectRef: 'ooaaprqrglvloucnnwrp',
      region: 'Paris',
    });
  });

  // Lightweight live connectivity check against Supabase Auth health endpoint
  // using ONLY the public URL and Publishable Key (never service_role).
  app.get('/api/config/connection-check', async (_req: Request, res: Response) => {
    const { url, publishableKey } = getServerSupabaseConfig();
    res.setHeader('Cache-Control', 'no-store');

    if (!isValidSupabaseUrl(url) || !publishableKey || isSecretKeyFormat(publishableKey)) {
      res.status(503).json({
        configured: false,
        reachable: false,
        httpStatus: null,
        hostMatchesProjectRef: false,
        error: 'Configuration Supabase publique absente ou invalide.',
      });
      return;
    }

    let hostMatchesProjectRef = false;
    try {
      const host = new URL(url).host.toLowerCase();
      hostMatchesProjectRef = host.includes('ooaaprqrglvloucnnwrp');
    } catch {
      hostMatchesProjectRef = false;
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      const healthUrl = `${url.replace(/\/+$/, '')}/auth/v1/health`;
      const response = await fetch(healthUrl, {
        method: 'GET',
        headers: {
          apikey: publishableKey,
          Accept: 'application/json',
        },
        signal: controller.signal,
      });
      clearTimeout(timeout);
      res.json({
        configured: true,
        reachable: response.ok,
        httpStatus: response.status,
        hostMatchesProjectRef,
      });
    } catch (err) {
      clearTimeout(timeout);
      res.status(502).json({
        configured: true,
        reachable: false,
        httpStatus: null,
        hostMatchesProjectRef,
        error:
          err instanceof Error && err.name === 'AbortError'
            ? 'Délai dépassé lors de la tentative de connexion à Supabase.'
            : 'Échec réseau lors de la tentative de connexion à Supabase.',
      });
    }
  });

  // Payment integration intentionally isolated — no provider selected yet.
  app.post('/api/payments/initiate', async (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.status(501).json({
      error:
        'Le paiement des abonnements n’est pas encore implémenté. Aucun prestataire de paiement n’a été sélectionné et aucune activation ne peut être déclenchée depuis le navigateur.',
      status: 'not_implemented',
    });
  });

  app.post('/api/payments/verify', async (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.status(501).json({
      error:
        'La vérification des paiements n’est pas encore implémentée. Aucun webhook de paiement n’est actif.',
      status: 'not_implemented',
    });
  });

  // Server-verified signed upload URLs strictly for active admin or super_admin in `user_roles`.
  app.post('/api/admin/storage/signed-url', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const auth = await verifyAuthenticatedUser(req);
    if (auth.status !== 200) {
      res.status(auth.status).json({ error: auth.error });
      return;
    }

    const [roleRes, profileRes] = await Promise.all([
      auth.client.from('user_roles').select('role').eq('user_id', auth.user.id),
      auth.client
        .from('profiles')
        .select('account_status')
        .eq('id', auth.user.id)
        .maybeSingle(),
    ]);

    if (roleRes.error || profileRes.error) {
      res.status(500).json({ error: 'Impossible de vérifier les autorisations administrateur.' });
      return;
    }

    const accountStatus = profileRes.data?.account_status;
    if (accountStatus === 'suspended' || accountStatus === 'restricted') {
      res.status(403).json({ error: 'Compte administrateur suspendu ou restreint.' });
      return;
    }

    const hasAdminRole = (roleRes.data ?? []).some(
      (row) => row.role === 'admin' || row.role === 'super_admin'
    );
    if (!hasAdminRole) {
      res.status(403).json({ error: 'Accès réservé aux administrateurs.' });
      return;
    }

    const bucket = typeof req.body?.bucket === 'string' ? req.body.bucket : '';
    const objectPath = typeof req.body?.path === 'string' ? req.body.path : '';
    if (!ALLOWED_STORAGE_BUCKETS.has(bucket)) {
      res.status(400).json({ error: 'Espace de stockage non autorisé.' });
      return;
    }
    if (!isSafeStoragePath(objectPath)) {
      res.status(400).json({ error: 'Chemin de fichier invalide.' });
      return;
    }
    if (!isAllowedUploadPath(objectPath)) {
      res.status(400).json({ error: 'Extension de fichier non autorisée.' });
      return;
    }

    const { data: signedData, error: signedError } = await auth.client.storage
      .from(bucket)
      .createSignedUploadUrl(objectPath);

    if (signedError || !signedData) {
      res.status(502).json({ error: 'Impossible de créer le lien de dépôt sécurisé.' });
      return;
    }

    res.json({ signedUrl: signedData.signedUrl, path: signedData.path });
  });

  // ---------------------------------------------------------------------------
  // Server-verified Super Admin & Founder routes
  // Strictly enforce `user_roles` ('super_admin'), active `account_status`,
  // immutable Founder protection, and write entries to `admin_activity_logs`.
  // ---------------------------------------------------------------------------
  const FOUNDER_ID = (process.env.FOUNDER_USER_ID || 'ccedb058-1145-4b80-8354-a3953fe9fcd4').trim();
  const FOUNDER_EMAIL = (process.env.FOUNDER_EMAIL || 'yombivictor@gmail.com').trim().toLowerCase();
  const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  function isProtectedFounder(userId?: string | null, email?: string | null): boolean {
    if (userId && FOUNDER_ID && userId === FOUNDER_ID) return true;
    if (email && FOUNDER_EMAIL && email.trim().toLowerCase() === FOUNDER_EMAIL) return true;
    return false;
  }

  async function verifySuperAdmin(req: Request) {
    const auth = await verifyAuthenticatedUser(req);
    if (auth.status !== 200) {
      return auth;
    }
    const [roleRes, profileRes] = await Promise.all([
      auth.client.from('user_roles').select('role').eq('user_id', auth.user.id),
      auth.client
        .from('profiles')
        .select('account_status, email')
        .eq('id', auth.user.id)
        .maybeSingle(),
    ]);
    if (roleRes.error || profileRes.error) {
      return {
        status: 500 as const,
        error: 'Impossible de vérifier les droits super administrateur.',
      };
    }
    const accountStatus = profileRes.data?.account_status;
    if (accountStatus === 'suspended' || accountStatus === 'restricted') {
      return { status: 403 as const, error: 'Compte suspendu ou restreint.' };
    }
    const isSuperAdmin = (roleRes.data ?? []).some((r) => r.role === 'super_admin');
    if (!isSuperAdmin) {
      return {
        status: 403 as const,
        error: 'Accès strictement réservé au Fondateur et aux Super Administrateurs.',
      };
    }
    const isFounder = isProtectedFounder(auth.user.id, auth.user.email || profileRes.data?.email);
    return {
      status: 200 as const,
      user: auth.user,
      client: auth.client,
      isFounder,
    };
  }

  async function writeAuditLog(
    client: SupabaseClient,
    params: {
      adminId: string;
      action: string;
      entityType: string;
      entityId?: string | null;
      details?: Record<string, unknown>;
    }
  ) {
    await client.from('admin_activity_logs').insert({
      admin_id: params.adminId,
      action: params.action,
      entity_type: params.entityType,
      entity_id: params.entityId || null,
      details: params.details ?? {},
    });
  }

  // Create a new admin account or promote an existing email to 'admin' ('super_admin' strictly by Founder)
  app.post('/api/super-admin/admins/create', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const auth = await verifySuperAdmin(req);
    if (auth.status !== 200) {
      res.status(auth.status).json({ error: auth.error });
      return;
    }

    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const role = req.body?.role === 'super_admin' ? 'super_admin' : 'admin';

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Adresse e-mail invalide.' });
      return;
    }
    if (role === 'super_admin' && !auth.isFounder) {
      res.status(403).json({
        error: 'Seul le Fondateur peut attribuer le rôle super_admin.',
      });
      return;
    }

    // Check if profile already exists
    const { data: existingProfile } = await auth.client
      .from('profiles')
      .select('id, email')
      .ilike('email', email)
      .maybeSingle();

    let targetUserId = existingProfile?.id ? String(existingProfile.id) : '';
    let createdNewUser = false;

    if (!targetUserId) {
      if (password.length < 10) {
        res.status(400).json({
          error:
            'Compte inexistant : fournissez un mot de passe temporaire d’au moins 10 caractères pour créer ce compte administrateur.',
        });
        return;
      }
      const { data: created, error: createErr } = await auth.client.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: fullName ? { full_name: fullName } : undefined,
      });
      if (createErr || !created.user) {
        res.status(400).json({ error: 'Impossible de créer le compte administrateur.' });
        return;
      }
      targetUserId = created.user.id;
      createdNewUser = true;
      if (fullName) {
        await auth.client
          .from('profiles')
          .update({ full_name: fullName, updated_at: new Date().toISOString() })
          .eq('id', targetUserId);
      }
    }

    const { data: existingRoles } = await auth.client
      .from('user_roles')
      .select('role')
      .eq('user_id', targetUserId);

    const alreadyHas = (existingRoles ?? []).some((r) => r.role === role);
    if (!alreadyHas) {
      const { error: roleErr } = await auth.client.from('user_roles').insert({
        user_id: targetUserId,
        role,
      });
      if (roleErr) {
        res.status(500).json({ error: 'Impossible d’attribuer le rôle dans user_roles.' });
        return;
      }
    }

    await writeAuditLog(auth.client, {
      adminId: auth.user.id,
      action: createdNewUser ? 'create_admin_account' : 'grant_admin_role',
      entityType: 'user_roles',
      entityId: targetUserId,
      details: { target_email: email, role, created_new_user: createdNewUser },
    });

    res.json({ ok: true, userId: targetUserId, role, createdNewUser });
  });

  // Grant or revoke 'admin' / 'super_admin' role with strict Founder protection
  app.post('/api/super-admin/roles/update', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const auth = await verifySuperAdmin(req);
    if (auth.status !== 200) {
      res.status(auth.status).json({ error: auth.error });
      return;
    }

    const targetUserId = typeof req.body?.targetUserId === 'string' ? req.body.targetUserId.trim() : '';
    const role = req.body?.role;
    const operation = req.body?.operation;

    if (!UUID_PATTERN.test(targetUserId)) {
      res.status(400).json({ error: 'Identifiant utilisateur invalide.' });
      return;
    }
    if (role !== 'admin' && role !== 'super_admin') {
      res.status(400).json({ error: 'Rôle cible non autorisé.' });
      return;
    }
    if (operation !== 'grant' && operation !== 'revoke') {
      res.status(400).json({ error: 'Opération de rôle invalide.' });
      return;
    }

    const { data: targetProfile } = await auth.client
      .from('profiles')
      .select('email')
      .eq('id', targetUserId)
      .maybeSingle();

    if (operation === 'revoke' && isProtectedFounder(targetUserId, targetProfile?.email)) {
      res.status(403).json({
        error: 'Protection absolue : le rôle du Fondateur ne peut jamais être retiré.',
      });
      return;
    }
    if (role === 'super_admin' && !auth.isFounder) {
      res.status(403).json({
        error: 'Seul le Fondateur peut attribuer ou retirer le rôle super_admin.',
      });
      return;
    }
    if (operation === 'revoke' && role === 'super_admin' && targetUserId === auth.user.id) {
      res.status(400).json({ error: 'Vous ne pouvez pas retirer votre propre rôle super_admin.' });
      return;
    }

    if (operation === 'grant') {
      const { data: existing } = await auth.client
        .from('user_roles')
        .select('id')
        .eq('user_id', targetUserId)
        .eq('role', role)
        .maybeSingle();
      if (!existing) {
        const { error } = await auth.client
          .from('user_roles')
          .insert({ user_id: targetUserId, role });
        if (error) {
          res.status(500).json({ error: 'Échec de l’attribution du rôle.' });
          return;
        }
      }
    } else {
      const { error } = await auth.client
        .from('user_roles')
        .delete()
        .eq('user_id', targetUserId)
        .eq('role', role);
      if (error) {
        res.status(500).json({ error: 'Échec du retrait du rôle.' });
        return;
      }
    }

    await writeAuditLog(auth.client, {
      adminId: auth.user.id,
      action: operation === 'grant' ? 'role_granted' : 'role_revoked',
      entityType: 'user_roles',
      entityId: targetUserId,
      details: { role, target_email: targetProfile?.email || null },
    });

    res.json({ ok: true });
  });

  // Update account status safely (never suspends Founder or self)
  app.post('/api/super-admin/accounts/status', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const auth = await verifySuperAdmin(req);
    if (auth.status !== 200) {
      res.status(auth.status).json({ error: auth.error });
      return;
    }

    const targetUserId = typeof req.body?.targetUserId === 'string' ? req.body.targetUserId.trim() : '';
    const accountStatus = req.body?.accountStatus;
    const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim().slice(0, 500) : '';

    if (!UUID_PATTERN.test(targetUserId)) {
      res.status(400).json({ error: 'Identifiant utilisateur invalide.' });
      return;
    }
    if (accountStatus !== 'active' && accountStatus !== 'restricted' && accountStatus !== 'suspended') {
      res.status(400).json({ error: 'Statut de compte invalide.' });
      return;
    }
    if (targetUserId === auth.user.id && accountStatus !== 'active') {
      res.status(400).json({ error: 'Vous ne pouvez pas suspendre ou restreindre votre propre compte.' });
      return;
    }

    const [targetProfileRes, targetRolesRes] = await Promise.all([
      auth.client.from('profiles').select('email, account_status').eq('id', targetUserId).maybeSingle(),
      auth.client.from('user_roles').select('role').eq('user_id', targetUserId),
    ]);
    if (isProtectedFounder(targetUserId, targetProfileRes.data?.email)) {
      res.status(403).json({
        error: 'Protection absolue : le compte du Fondateur ne peut jamais être suspendu ou modifié ici.',
      });
      return;
    }
    const targetIsSuper = (targetRolesRes.data ?? []).some((r) => r.role === 'super_admin');
    if (targetIsSuper && !auth.isFounder) {
      res.status(403).json({
        error: 'Seul le Fondateur peut modifier le statut d’un compte super_admin.',
      });
      return;
    }

    const { error } = await auth.client
      .from('profiles')
      .update({
        account_status: accountStatus,
        restriction_reason: accountStatus === 'active' ? null : reason || null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', targetUserId);
    if (error) {
      res.status(500).json({ error: 'Impossible de mettre à jour le statut du compte.' });
      return;
    }

    await writeAuditLog(auth.client, {
      adminId: auth.user.id,
      action: 'account_status_changed',
      entityType: 'profiles',
      entityId: targetUserId,
      details: {
        previous_status: targetProfileRes.data?.account_status || null,
        new_status: accountStatus,
        reason: accountStatus === 'active' ? null : reason || null,
      },
    });

    res.json({ ok: true });
  });

  // Revoke a user's registered device (audited)
  app.post('/api/super-admin/devices/revoke', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const auth = await verifySuperAdmin(req);
    if (auth.status !== 200) {
      res.status(auth.status).json({ error: auth.error });
      return;
    }

    const deviceId = typeof req.body?.deviceId === 'string' ? req.body.deviceId.trim() : '';
    if (!UUID_PATTERN.test(deviceId)) {
      res.status(400).json({ error: 'Identifiant d’appareil invalide.' });
      return;
    }

    const { data: device } = await auth.client
      .from('device_registrations')
      .select('id, user_id, device_name')
      .eq('id', deviceId)
      .maybeSingle();

    if (!device) {
      res.status(404).json({ error: 'Appareil introuvable.' });
      return;
    }

    const { error } = await auth.client
      .from('device_registrations')
      .update({
        is_active: false,
        revoked_at: new Date().toISOString(),
      })
      .eq('id', deviceId);
    if (error) {
      res.status(500).json({ error: 'Impossible de révoquer cet appareil.' });
      return;
    }

    await writeAuditLog(auth.client, {
      adminId: auth.user.id,
      action: 'device_revoked',
      entityType: 'device_registrations',
      entityId: deviceId,
      details: { target_user_id: device.user_id, device_name: device.device_name || null },
    });

    res.json({ ok: true });
  });

  // Update existing subscription plan pricing/duration/status (no fake payment activation)
  app.post('/api/super-admin/plans/update', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const auth = await verifySuperAdmin(req);
    if (auth.status !== 200) {
      res.status(auth.status).json({ error: auth.error });
      return;
    }

    const planId = typeof req.body?.planId === 'string' ? req.body.planId.trim() : '';
    const price = Number(req.body?.price);
    const durationDays = Number(req.body?.durationDays);
    const description =
      typeof req.body?.description === 'string' ? req.body.description.trim().slice(0, 600) : null;
    const isActive = typeof req.body?.isActive === 'boolean' ? req.body.isActive : true;

    if (!UUID_PATTERN.test(planId)) {
      res.status(400).json({ error: 'Identifiant de forfait invalide.' });
      return;
    }
    if (!Number.isFinite(price) || price < 0 || price > 10000000) {
      res.status(400).json({ error: 'Tarif invalide.' });
      return;
    }
    if (!Number.isInteger(durationDays) || durationDays < 1 || durationDays > 3650) {
      res.status(400).json({ error: 'Durée invalide (1 à 3650 jours).' });
      return;
    }

    const { error } = await auth.client
      .from('subscription_plans')
      .update({
        price,
        duration_days: durationDays,
        description: description || null,
        is_active: isActive,
        updated_at: new Date().toISOString(),
      })
      .eq('id', planId);

    if (error) {
      res.status(500).json({ error: 'Impossible de mettre à jour le forfait.' });
      return;
    }

    await writeAuditLog(auth.client, {
      adminId: auth.user.id,
      action: 'subscription_plan_updated',
      entityType: 'subscription_plans',
      entityId: planId,
      details: { price, duration_days: durationDays, is_active: isActive },
    });

    res.json({ ok: true });
  });

  // Manual subscription management (extend / cancel / expire — never simulates a payment)
  app.post('/api/super-admin/subscriptions/manage', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const auth = await verifySuperAdmin(req);
    if (auth.status !== 200) {
      res.status(auth.status).json({ error: auth.error });
      return;
    }

    const subscriptionId =
      typeof req.body?.subscriptionId === 'string' ? req.body.subscriptionId.trim() : '';
    const action = req.body?.action;
    const extendDays = Number(req.body?.extendDays || 0);
    const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim().slice(0, 400) : '';

    if (!UUID_PATTERN.test(subscriptionId)) {
      res.status(400).json({ error: 'Identifiant d’abonnement invalide.' });
      return;
    }
    if (action !== 'extend' && action !== 'cancel' && action !== 'expire') {
      res.status(400).json({ error: 'Action d’abonnement invalide.' });
      return;
    }

    const { data: sub, error: subErr } = await auth.client
      .from('subscriptions')
      .select('id, user_id, status, expires_at')
      .eq('id', subscriptionId)
      .maybeSingle();
    if (subErr || !sub) {
      res.status(404).json({ error: 'Abonnement introuvable.' });
      return;
    }

    const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (action === 'extend') {
      if (!Number.isInteger(extendDays) || extendDays < 1 || extendDays > 365) {
        res.status(400).json({ error: 'Nombre de jours invalide (1 à 365).' });
        return;
      }
      const baseMs =
        sub.expires_at && new Date(sub.expires_at).getTime() > Date.now()
          ? new Date(sub.expires_at).getTime()
          : Date.now();
      updates.expires_at = new Date(baseMs + extendDays * 86400000).toISOString();
    } else if (action === 'cancel') {
      updates.status = 'cancelled';
    } else if (action === 'expire') {
      updates.status = 'expired';
      updates.expires_at = new Date().toISOString();
    }

    const { error: updErr } = await auth.client
      .from('subscriptions')
      .update(updates)
      .eq('id', subscriptionId);
    if (updErr) {
      res.status(500).json({ error: 'Impossible de mettre à jour l’abonnement.' });
      return;
    }

    await writeAuditLog(auth.client, {
      adminId: auth.user.id,
      action: `subscription_${action}`,
      entityType: 'subscriptions',
      entityId: subscriptionId,
      details: {
        target_user_id: sub.user_id,
        previous_status: sub.status,
        extend_days: action === 'extend' ? extendDays : null,
        reason: reason || null,
        note: 'manual_super_admin_action_no_payment_simulated',
      },
    });

    res.json({ ok: true });
  });

  // Safe error handler for malformed JSON bodies and unexpected Express errors.
  app.use((err: unknown, _req: Request, res: Response, _next: express.NextFunction) => {
    const isSyntaxErr =
      err instanceof SyntaxError && typeof (err as { status?: unknown }).status === 'number';
    if (isSyntaxErr) {
      res.status(400).json({ error: 'Requête JSON invalide.' });
      return;
    }
    res.status(500).json({ error: 'Une erreur serveur interne est survenue.' });
  });

  if (!IS_PRODUCTION) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    const indexHtmlPath = path.resolve(distDir, 'index.html');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(indexHtmlPath);
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`TCF CANADA PRO server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
