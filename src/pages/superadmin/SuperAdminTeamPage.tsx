import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  ShieldCheck,
  Crown,
  UserPlus,
  AlertCircle,
  CheckCircle2,
  RefreshCw,
} from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { ErrorState } from '../../components/shared/ErrorState';
import { StatusText } from '../../components/shared/StatusText';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { isFounderAccount } from '../../config/constants';
import {
  createOrPromoteAdminApi,
  updateAccountStatusSuperAdminApi,
  updateRoleApi,
} from '../../services/api/serverApi';
import { listAdminActivityLogs, listAllProfiles } from '../../services/supabase/database';
import type { AdminActivityLog, UserProfile } from '../../types';

export function SuperAdminTeamPage() {
  const { isConfigured, isSuperAdmin, isFounder, session, user: currentUser } = useAuth();
  const { lang, t } = useLanguage();
  const [profiles, setProfiles] = useState<UserProfile[]>([]);
  const [logs, setLogs] = useState<AdminActivityLog[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Create / promote form
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [newRole, setNewRole] = useState<'admin' | 'super_admin'>('admin');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [confirmAction, setConfirmAction] = useState<{
    key: string;
    label: string;
    run: () => Promise<void>;
  } | null>(null);

  const locale = lang === 'fr' ? 'fr-FR' : 'en-CA';
  const accessToken = session?.access_token ?? null;

  const loadData = useCallback(async () => {
    if (!isConfigured || !isSuperAdmin) return;
    setLoading(true);
    setLoadError(null);
    const [pRes, lRes] = await Promise.all([listAllProfiles(), listAdminActivityLogs(30)]);
    if (pRes.error) {
      setProfiles([]);
      setLoadError(pRes.error);
    } else {
      setProfiles(pRes.data ?? []);
    }
    if (lRes.data) {
      setLogs(
        lRes.data.filter(
          (item) =>
            item.entityType === 'user_roles' ||
            item.action.includes('admin') ||
            item.action.includes('role')
        )
      );
    }
    setLoading(false);
  }, [isConfigured, isSuperAdmin]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const adminAccounts = profiles.filter(
    (p) => p.role === 'admin' || p.role === 'super_admin' || isFounderAccount(p.id, p.email)
  );

  async function handleCreateOrPromote(e: FormEvent) {
    e.preventDefault();
    setNotice(null);
    setBusy(true);
    const res = await createOrPromoteAdminApi(accessToken, {
      email,
      fullName: fullName || undefined,
      password: password || undefined,
      role: newRole === 'super_admin' && isFounder ? 'super_admin' : 'admin',
    });
    setBusy(false);
    if (res.error) {
      setNotice({ tone: 'err', text: res.error });
      return;
    }
    setEmail('');
    setFullName('');
    setPassword('');
    setNewRole('admin');
    setNotice({
      tone: 'ok',
      text: res.data?.createdNewUser
        ? t('Compte administrateur créé et journalisé.', 'Administrator account created and audited.')
        : t('Rôle administrateur attribué et journalisé.', 'Administrator role granted and audited.'),
    });
    await loadData();
  }

  async function runRoleChange(
    target: UserProfile,
    role: 'admin' | 'super_admin',
    operation: 'grant' | 'revoke'
  ) {
    setBusy(true);
    setNotice(null);
    const res = await updateRoleApi(accessToken, {
      targetUserId: target.id,
      role,
      operation,
    });
    setBusy(false);
    setConfirmAction(null);
    if (res.error) {
      setNotice({ tone: 'err', text: res.error });
      return;
    }
    setNotice({
      tone: 'ok',
      text: t('Modification du rôle enregistrée et journalisée.', 'Role change saved and audited.'),
    });
    await loadData();
  }

  async function runStatusChange(
    target: UserProfile,
    accountStatus: 'active' | 'suspended'
  ) {
    setBusy(true);
    setNotice(null);
    const res = await updateAccountStatusSuperAdminApi(accessToken, {
      targetUserId: target.id,
      accountStatus,
      reason:
        accountStatus === 'suspended'
          ? 'Désactivation administrative depuis l’espace Fondateur'
          : undefined,
    });
    setBusy(false);
    setConfirmAction(null);
    if (res.error) {
      setNotice({ tone: 'err', text: res.error });
      return;
    }
    setNotice({
      tone: 'ok',
      text: t('Statut du compte administrateur mis à jour.', 'Administrator account status updated.'),
    });
    await loadData();
  }

  return (
    <AppShell
      variant="admin"
      breadcrumb={t('Super administration / Équipe', 'Super Admin / Team')}
      sectionTitle={t('Administrateurs et hiérarchie des rôles', 'Administrators & Role Hierarchy')}
      action={
        <button
          type="button"
          onClick={loadData}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD3E1] bg-white px-3 py-1.5 text-xs font-medium text-[#0B162C] hover:bg-[#F4F6FA] disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>{t('Actualiser', 'Refresh')}</span>
        </button>
      }
    >
      <div className="rounded-lg border border-[#E2E7F0] bg-[#F8FAFD] px-4 py-3 text-xs text-[#334155]">
        {t(
          'Sécurité : toute création de compte, attribution ou retrait de rôle passe exclusivement par les routes serveur vérifiées et est inscrite dans admin_activity_logs. Le compte Fondateur est strictement protégé contre toute rétrogradation ou suspension.',
          'Security: all account creation and role changes go strictly through verified server routes and are written to admin_activity_logs. The Founder account is immutably protected.'
        )}
      </div>

      {notice ? (
        <div
          role={notice.tone === 'err' ? 'alert' : 'status'}
          className={`flex items-start gap-2 rounded-lg border px-4 py-3 text-xs ${
            notice.tone === 'ok'
              ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#166534]'
              : 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
          }`}
        >
          {notice.tone === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          )}
          <span>{notice.text}</span>
        </div>
      ) : null}

      {confirmAction ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 text-xs text-[#92400E]">
          <span>{confirmAction.label}</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={confirmAction.run}
              className="rounded-md bg-[#92400E] px-3 py-1.5 font-medium text-white hover:bg-[#78350F] disabled:opacity-50 cursor-pointer"
            >
              {t('Confirmer', 'Confirm')}
            </button>
            <button
              type="button"
              onClick={() => setConfirmAction(null)}
              className="rounded-md border border-[#F59E0B] bg-white px-3 py-1.5 font-medium text-[#92400E] cursor-pointer"
            >
              {t('Annuler', 'Cancel')}
            </button>
          </div>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Create / Promote Form */}
        <section className="lg:col-span-4 rounded-xl border border-[#E2E7F0] bg-white p-6 space-y-4 h-fit">
          <div className="flex items-center gap-2">
            <UserPlus className="w-4 h-4 text-[#1D56EB]" aria-hidden="true" />
            <h2 className="font-display text-base font-semibold text-[#0B162C]">
              {t('Créer ou promouvoir un administrateur', 'Create or promote admin')}
            </h2>
          </div>
          <form onSubmit={handleCreateOrPromote} className="space-y-3">
            <div>
              <label htmlFor="adm-email" className="block text-xs font-medium text-[#334155]">
                {t('Adresse e-mail', 'Email address')}
              </label>
              <input
                id="adm-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@domaine.com"
                className="mt-1 w-full rounded-lg border border-[#CBD3E1] px-3 py-2 text-sm text-[#0B162C]"
              />
            </div>
            <div>
              <label htmlFor="adm-name" className="block text-xs font-medium text-[#334155]">
                {t('Nom complet (si nouveau compte)', 'Full name (if new account)')}
              </label>
              <input
                id="adm-name"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#CBD3E1] px-3 py-2 text-sm text-[#0B162C]"
              />
            </div>
            <div>
              <label htmlFor="adm-pwd" className="block text-xs font-medium text-[#334155]">
                {t(
                  'Mot de passe temporaire (min. 10 car. si nouveau compte)',
                  'Temporary password (min 10 chars if new)'
                )}
              </label>
              <input
                id="adm-pwd"
                type="password"
                minLength={password ? 10 : undefined}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#CBD3E1] px-3 py-2 text-sm text-[#0B162C]"
              />
            </div>
            <div>
              <label htmlFor="adm-role" className="block text-xs font-medium text-[#334155]">
                {t('Rôle à attribuer', 'Role to assign')}
              </label>
              <select
                id="adm-role"
                value={newRole}
                onChange={(e) => setNewRole(e.target.value as 'admin' | 'super_admin')}
                className="mt-1 w-full rounded-lg border border-[#CBD3E1] bg-white px-3 py-2 text-sm text-[#0B162C]"
              >
                <option value="admin">{t('Administrateur (admin)', 'Administrator (admin)')}</option>
                {isFounder ? (
                  <option value="super_admin">
                    {t('Super administrateur (super_admin)', 'Super admin (super_admin)')}
                  </option>
                ) : null}
              </select>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-lg bg-[#1D56EB] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#1746C4] disabled:opacity-50 cursor-pointer"
            >
              {busy ? t('Traitement…', 'Processing...') : t('Valider', 'Submit')}
            </button>
          </form>
        </section>

        {/* Admin Directory */}
        <section className="lg:col-span-8 space-y-4">
          {loading ? (
            <div className="h-40 animate-pulse rounded-xl bg-[#E8ECF3]" />
          ) : loadError ? (
            <ErrorState
              title={t('Impossible de charger les administrateurs', 'Unable to load administrators')}
              message={loadError}
              onRetry={loadData}
              retrying={loading}
            />
          ) : (
            <div className="overflow-x-auto rounded-xl border border-[#E2E7F0] bg-white">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#E2E7F0] bg-[#F8FAFD] text-xs font-medium text-[#475569]">
                  <tr>
                    <th className="px-4 py-3">{t('Compte', 'Account')}</th>
                    <th className="px-4 py-3">{t('Rôle', 'Role')}</th>
                    <th className="px-4 py-3">{t('Statut', 'Status')}</th>
                    <th className="px-4 py-3 text-right">{t('Actions', 'Actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF2F7]">
                  {adminAccounts.map((acc) => {
                    const accIsFounder = isFounderAccount(acc.id, acc.email);
                    const isSelf = currentUser?.id === acc.id;
                    const canTouch = !accIsFounder && (acc.role !== 'super_admin' || isFounder);
                    return (
                      <tr key={acc.id}>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1.5 font-medium text-[#0B162C]">
                            {accIsFounder ? (
                              <Crown className="w-3.5 h-3.5 text-amber-500 shrink-0" aria-hidden="true" />
                            ) : (
                              <ShieldCheck className="w-3.5 h-3.5 text-[#1D56EB] shrink-0" aria-hidden="true" />
                            )}
                            <span>{acc.fullName || acc.email}</span>
                          </div>
                          <div className="text-xs text-[#64748B]">{acc.email}</div>
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-[#334155]">
                          {accIsFounder ? t('FONDATEUR / super_admin', 'FOUNDER / super_admin') : acc.role}
                        </td>
                        <td className="px-4 py-3">
                          <StatusText
                            tone={acc.accountStatus === 'suspended' ? 'warning' : 'success'}
                            label={
                              acc.accountStatus === 'suspended'
                                ? t('Suspendu', 'Suspended')
                                : acc.accountStatus === 'restricted'
                                  ? t('Restreint', 'Restricted')
                                  : t('Actif', 'Active')
                            }
                          />
                        </td>
                        <td className="px-4 py-3 text-right">
                          {accIsFounder ? (
                            <span className="text-[11px] font-medium text-[#64748B]">
                              {t('Protégé', 'Protected')}
                            </span>
                          ) : !canTouch || isSelf ? (
                            <span className="text-[11px] text-[#64748B]">—</span>
                          ) : (
                            <div className="inline-flex flex-wrap justify-end gap-1.5">
                              {acc.role === 'admin' && isFounder ? (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() =>
                                    setConfirmAction({
                                      key: `prom-${acc.id}`,
                                      label: t(
                                        `Promouvoir ${acc.email} en super_admin ?`,
                                        `Promote ${acc.email} to super_admin?`
                                      ),
                                      run: () => runRoleChange(acc, 'super_admin', 'grant'),
                                    })
                                  }
                                  className="rounded-md border border-[#CBD3E1] px-2 py-1 text-[11px] font-medium text-[#0B162C] hover:bg-[#F4F6FA] cursor-pointer"
                                >
                                  {t('Promouvoir', 'Promote')}
                                </button>
                              ) : null}
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  setConfirmAction({
                                    key: `rev-${acc.id}`,
                                    label: t(
                                      `Retirer le rôle ${acc.role} de ${acc.email} ?`,
                                      `Revoke ${acc.role} role from ${acc.email}?`
                                    ),
                                    run: () =>
                                      runRoleChange(
                                        acc,
                                        acc.role === 'super_admin' ? 'super_admin' : 'admin',
                                        'revoke'
                                      ),
                                  })
                                }
                                className="rounded-md border border-[#FECACA] px-2 py-1 text-[11px] font-medium text-[#991B1B] hover:bg-[#FEF2F2] cursor-pointer"
                              >
                                {t('Retirer rôle', 'Revoke role')}
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => {
                                  const next = acc.accountStatus === 'suspended' ? 'active' : 'suspended';
                                  setConfirmAction({
                                    key: `st-${acc.id}`,
                                    label:
                                      next === 'suspended'
                                        ? t(`Suspendre le compte ${acc.email} ?`, `Suspend ${acc.email}?`)
                                        : t(`Réactiver le compte ${acc.email} ?`, `Reactivate ${acc.email}?`),
                                    run: () => runStatusChange(acc, next),
                                  });
                                }}
                                className="rounded-md border border-[#CBD3E1] px-2 py-1 text-[11px] font-medium text-[#0B162C] hover:bg-[#F4F6FA] cursor-pointer"
                              >
                                {acc.accountStatus === 'suspended'
                                  ? t('Réactiver', 'Reactivate')
                                  : t('Désactiver', 'Disable')}
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Role & Admin Activity Trail */}
          <div className="rounded-xl border border-[#E2E7F0] bg-white p-5">
            <h3 className="font-display text-sm font-semibold text-[#0B162C]">
              {t('Journal des actions administrateurs & rôles', 'Admin & role activity log')}
            </h3>
            {logs.length === 0 ? (
              <p className="mt-2 text-xs text-[#64748B]">
                {t(
                  'Aucun événement de gestion de rôle enregistré pour le moment.',
                  'No role management events recorded yet.'
                )}
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-[#EEF2F7] text-xs">
                {logs.slice(0, 10).map((entry) => (
                  <li key={entry.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <span className="font-medium text-[#0B162C]">{entry.action}</span>
                    <span className="font-mono text-[#64748B]">
                      {new Date(entry.createdAt).toLocaleString(locale)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
