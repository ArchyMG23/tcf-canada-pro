import { useCallback, useEffect, useState } from 'react';
import {
  Users,
  Search,
  ShieldAlert,
  CheckCircle2,
  AlertCircle,
  X,
  Laptop,
  Crown,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { EmptyState } from '../../components/shared/EmptyState';
import { ErrorState } from '../../components/shared/ErrorState';
import { StatusText } from '../../components/shared/StatusText';
import { isFounderAccount } from '../../config/constants';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import {
  revokeDeviceSuperAdminApi,
  updateAccountStatusSuperAdminApi,
} from '../../services/api/serverApi';
import {
  listAllProfiles,
  listCandidateSubscriptions,
  listExamResults,
  listExamSessions,
  listRegisteredDevices,
  updateProfileAccountStatus,
} from '../../services/supabase/database';
import type {
  CandidateSubscription,
  ExamResult,
  ExamSession,
  RegisteredDevice,
  UserProfile,
} from '../../types';

const PAGE_SIZE = 15;

export function AdminCandidatesPage() {
  const { isConfigured, isAdmin, isSuperAdmin, session, user: currentUser } = useAuth();
  const { lang, t } = useLanguage();
  const [profiles, setProfiles] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'ALL' | 'candidate' | 'admin' | 'super_admin'>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'active' | 'restricted' | 'suspended'>('ALL');
  const [page, setPage] = useState(1);

  const [selected, setSelected] = useState<UserProfile | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [selectedSubs, setSelectedSubs] = useState<CandidateSubscription[]>([]);
  const [selectedSessions, setSelectedSessions] = useState<ExamSession[]>([]);
  const [selectedResults, setSelectedResults] = useState<ExamResult[]>([]);
  const [selectedDevices, setSelectedDevices] = useState<RegisteredDevice[]>([]);
  const [devicesError, setDevicesError] = useState<string | null>(null);
  const [confirmRevokeDeviceId, setConfirmRevokeDeviceId] = useState<string | null>(null);
  const [revokingDeviceId, setRevokingDeviceId] = useState<string | null>(null);
  const [deviceNotice, setDeviceNotice] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);

  const [nextStatus, setNextStatus] = useState<'active' | 'restricted' | 'suspended'>('active');
  const [reason, setReason] = useState('');
  const [savingStatus, setSavingStatus] = useState(false);
  const [statusNotice, setStatusNotice] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);

  const locale = lang === 'fr' ? 'fr-FR' : 'en-CA';
  const accessToken = session?.access_token ?? null;

  const loadProfiles = useCallback(async () => {
    if (!isConfigured || !isAdmin) return;
    setLoading(true);
    setLoadError(null);
    const res = await listAllProfiles();
    if (res.error) {
      setProfiles([]);
      setLoadError(res.error);
    } else {
      setProfiles(res.data ?? []);
    }
    setLoading(false);
  }, [isConfigured, isAdmin]);

  useEffect(() => {
    loadProfiles();
  }, [loadProfiles]);

  useEffect(() => {
    setPage(1);
  }, [search, roleFilter, statusFilter]);

  async function openCandidateDetail(profile: UserProfile) {
    setSelected(profile);
    setStatusNotice(null);
    setDeviceNotice(null);
    setConfirmRevokeDeviceId(null);
    setDetailError(null);
    setDevicesError(null);
    setNextStatus(
      profile.accountStatus === 'restricted' || profile.accountStatus === 'suspended'
        ? profile.accountStatus
        : 'active'
    );
    setReason(profile.restrictionReason || '');
    setDetailLoading(true);

    const [subsRes, sessRes, resRes, devRes] = await Promise.all([
      listCandidateSubscriptions(profile.id),
      listExamSessions(profile.id),
      listExamResults(profile.id),
      listRegisteredDevices(profile.id),
    ]);
    setSelectedSubs(subsRes.data ?? []);
    setSelectedSessions(sessRes.data ?? []);
    setSelectedResults(resRes.data ?? []);
    if (devRes.error) {
      setSelectedDevices([]);
      setDevicesError(devRes.error);
    } else {
      setSelectedDevices(devRes.data ?? []);
    }
    const err = subsRes.error || sessRes.error || resRes.error;
    if (err) setDetailError(err);
    setDetailLoading(false);
  }

  function canModifyAccountStatus(target: UserProfile): boolean {
    if (!isAdmin) return false;
    if (isFounderAccount(target.id, target.email)) return false;
    if (currentUser && target.id === currentUser.id) return false;
    if (target.role === 'super_admin') return false;
    if (target.role === 'admin' && !isSuperAdmin) return false;
    return true;
  }

  async function handleUpdateStatus() {
    if (!selected || !canModifyAccountStatus(selected)) return;
    setSavingStatus(true);
    setStatusNotice(null);
    const res = isSuperAdmin
      ? await updateAccountStatusSuperAdminApi(accessToken, {
          targetUserId: selected.id,
          accountStatus: nextStatus,
          reason: reason.trim() || undefined,
        })
      : await updateProfileAccountStatus(selected.id, nextStatus, reason);
    setSavingStatus(false);
    if (res.error) {
      setStatusNotice({ tone: 'err', text: res.error });
      return;
    }
    setStatusNotice({
      tone: 'ok',
      text: isSuperAdmin
        ? t('Statut mis à jour et journalisé.', 'Status updated and audited.')
        : t('Statut du compte mis à jour dans Supabase.', 'Account status updated in Supabase.'),
    });
    setSelected({
      ...selected,
      accountStatus: nextStatus,
      restrictionReason: nextStatus === 'active' ? null : reason.trim() || null,
    });
    await loadProfiles();
  }

  async function handleRevokeDevice(deviceId: string) {
    if (!isSuperAdmin || !selected) return;
    setRevokingDeviceId(deviceId);
    setDeviceNotice(null);
    const res = await revokeDeviceSuperAdminApi(accessToken, deviceId);
    setRevokingDeviceId(null);
    setConfirmRevokeDeviceId(null);
    if (res.error) {
      setDeviceNotice({ tone: 'err', text: res.error });
      return;
    }
    setDeviceNotice({
      tone: 'ok',
      text: t('Appareil révoqué et action journalisée.', 'Device revoked and audited.'),
    });
    const refreshed = await listRegisteredDevices(selected.id);
    if (refreshed.data) setSelectedDevices(refreshed.data);
  }

  const filtered = profiles.filter((p) => {
    if (roleFilter !== 'ALL' && p.role !== roleFilter) return false;
    if (statusFilter !== 'ALL' && (p.accountStatus || 'active') !== statusFilter) return false;
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return p.email.toLowerCase().includes(q) || (p.fullName || '').toLowerCase().includes(q);
  });
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  function formatRole(role: UserProfile['role']): string {
    if (role === 'super_admin') return t('Super administrateur', 'Super admin');
    if (role === 'admin') return t('Administrateur', 'Admin');
    return t('Candidat', 'Candidate');
  }

  function formatAccountStatus(status?: string | null): {
    label: string;
    tone: 'success' | 'warning' | 'neutral';
  } {
    if (status === 'suspended') return { label: t('Suspendu', 'Suspended'), tone: 'warning' };
    if (status === 'restricted') return { label: t('Restreint', 'Restricted'), tone: 'warning' };
    if (status === 'active') return { label: t('Actif', 'Active'), tone: 'success' };
    return { label: status || '—', tone: 'neutral' };
  }

  return (
    <AppShell
      variant="admin"
      breadcrumb={t('Console d’administration / Comptes', 'Administration Console / Accounts')}
      sectionTitle={t('Comptes candidats', 'Candidate Accounts')}
    >
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[240px] max-w-md">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#64748B]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t(
              'Rechercher un candidat par nom ou courriel...',
              'Search candidate by name or email...'
            )}
            className="w-full rounded-lg border border-[#CBD3E1] bg-white pl-9 pr-3.5 py-2 text-sm text-[#0B162C] focus:border-[#2563EB] focus:outline-none"
          />
        </div>

        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value as typeof roleFilter)}
          className="rounded-lg border border-[#CBD3E1] bg-white px-3 py-2 text-xs text-[#0B162C]"
        >
          <option value="ALL">{t('Tous les rôles', 'All roles')}</option>
          <option value="candidate">{t('Candidat', 'Candidate')}</option>
          <option value="admin">{t('Administrateur', 'Admin')}</option>
          <option value="super_admin">{t('Super administrateur', 'Super admin')}</option>
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
          className="rounded-lg border border-[#CBD3E1] bg-white px-3 py-2 text-xs text-[#0B162C]"
        >
          <option value="ALL">{t('Tous les statuts', 'All statuses')}</option>
          <option value="active">{t('Actif', 'Active')}</option>
          <option value="restricted">{t('Restreint', 'Restricted')}</option>
          <option value="suspended">{t('Suspendu', 'Suspended')}</option>
        </select>
      </div>

      {loading ? (
        <div className="h-40 animate-pulse rounded-xl bg-[#E8ECF3]" />
      ) : loadError ? (
        <ErrorState
          title={t(
            'Impossible de charger les comptes candidats',
            'Unable to load candidate accounts'
          )}
          message={loadError}
          onRetry={loadProfiles}
          retrying={loading}
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className={selected ? 'lg:col-span-7' : 'lg:col-span-12'}>
            {filtered.length === 0 ? (
              <EmptyState
                icon={Users}
                title={t('Aucun compte trouvé', 'No accounts found')}
                description={t(
                  'Les profils enregistrés dans la base de données s’afficheront ici pour les administrateurs autorisés.',
                  'Registered profiles stored in the database will appear here for authorized administrators.'
                )}
              />
            ) : (
              <div className="space-y-3">
                <div className="overflow-x-auto rounded-xl border border-[#E2E7F0] bg-white">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-[#E2E7F0] bg-[#F8FAFD] text-xs font-medium text-[#475569]">
                      <tr>
                        <th className="px-5 py-3">{t('Nom', 'Name')}</th>
                        <th className="px-5 py-3">{t('Courriel', 'Email')}</th>
                        <th className="px-5 py-3">{t('Rôle', 'Role')}</th>
                        <th className="px-5 py-3">{t('Statut', 'Status')}</th>
                        <th className="px-5 py-3">{t('Inscription', 'Registered')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EEF2F7]">
                      {paged.map((user) => {
                        const st = formatAccountStatus(user.accountStatus);
                        const active = selected?.id === user.id;
                        const rowIsFounder = isFounderAccount(user.id, user.email);
                        return (
                          <tr
                            key={user.id}
                            onClick={() => openCandidateDetail(user)}
                            className={`cursor-pointer transition-colors ${
                              active ? 'bg-[#EFF6FF]' : 'hover:bg-[#F8FAFD]'
                            }`}
                          >
                            <td className="px-5 py-3 font-medium text-[#0B162C]">
                              <div className="flex items-center gap-1.5">
                                {rowIsFounder ? (
                                  <Crown className="w-3.5 h-3.5 text-amber-500 shrink-0" aria-hidden="true" />
                                ) : null}
                                <span>{user.fullName || '—'}</span>
                              </div>
                            </td>
                            <td className="px-5 py-3 text-[#334155]">{user.email}</td>
                            <td className="px-5 py-3 text-xs text-[#475569]">
                              {rowIsFounder
                                ? t('Fondateur', 'Founder')
                                : formatRole(user.role)}
                            </td>
                            <td className="px-5 py-3">
                              <StatusText tone={st.tone} label={st.label} />
                            </td>
                            <td className="px-5 py-3 font-mono text-xs text-[#64748B]">
                              {user.createdAt ? new Date(user.createdAt).toLocaleDateString(locale) : '—'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {totalPages > 1 ? (
                  <div className="flex items-center justify-between text-xs text-[#475569]">
                    <span>
                      {t(
                        `Page ${page} / ${totalPages} · ${filtered.length} compte(s)`,
                        `Page ${page} / ${totalPages} · ${filtered.length} account(s)`
                      )}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={page <= 1}
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                        className="inline-flex items-center gap-1 rounded-md border border-[#CBD3E1] bg-white px-2.5 py-1 disabled:opacity-40 cursor-pointer"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{t('Précédent', 'Prev')}</span>
                      </button>
                      <button
                        type="button"
                        disabled={page >= totalPages}
                        onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                        className="inline-flex items-center gap-1 rounded-md border border-[#CBD3E1] bg-white px-2.5 py-1 disabled:opacity-40 cursor-pointer"
                      >
                        <span>{t('Suivant', 'Next')}</span>
                        <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ) : null}
              </div>
            )}
          </div>

          {selected ? (
            <aside className="lg:col-span-5 rounded-xl border border-[#E2E7F0] bg-white p-5 space-y-5 h-fit">
              <div className="flex items-start justify-between gap-2 border-b border-[#EEF2F7] pb-3">
                <div>
                  <h2 className="font-display text-base font-semibold text-[#0B162C]">
                    {selected.fullName || selected.email}
                  </h2>
                  <p className="text-xs text-[#475569]">{selected.email}</p>
                  <p className="mt-1 font-mono text-[11px] text-[#64748B]">
                    {formatRole(selected.role)} · {selected.phone || t('Téléphone non renseigné', 'No phone')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  aria-label={t('Fermer', 'Close')}
                  className="text-[#64748B] hover:text-[#0B162C] cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              {detailLoading ? (
                <div className="h-24 animate-pulse rounded-lg bg-[#E8ECF3]" />
              ) : (
                <>
                  {detailError ? (
                    <div
                      role="alert"
                      className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs text-[#991B1B]"
                    >
                      {detailError}
                    </div>
                  ) : null}

                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-lg border border-[#E2E7F0] bg-[#F8FAFD] p-2.5">
                      <div className="font-mono text-base font-semibold text-[#0B162C]">
                        {selectedSubs.length}
                      </div>
                      <div className="text-[10px] text-[#64748B]">
                        {t('Abonnements', 'Subs')}
                      </div>
                    </div>
                    <div className="rounded-lg border border-[#E2E7F0] bg-[#F8FAFD] p-2.5">
                      <div className="font-mono text-base font-semibold text-[#0B162C]">
                        {selectedSessions.length}
                      </div>
                      <div className="text-[10px] text-[#64748B]">
                        {t('Sessions', 'Sessions')}
                      </div>
                    </div>
                    <div className="rounded-lg border border-[#E2E7F0] bg-[#F8FAFD] p-2.5">
                      <div className="font-mono text-base font-semibold text-[#0B162C]">
                        {selectedResults.length}
                      </div>
                      <div className="text-[10px] text-[#64748B]">
                        {t('Résultats', 'Results')}
                      </div>
                    </div>
                  </div>
                  {/* Registered Devices */}
                  <div className="space-y-2.5 border-t border-[#EEF2F7] pt-4">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#0B162C]">
                      <Laptop className="w-4 h-4 text-[#1D56EB]" aria-hidden="true" />
                      <span>
                        {t(
                          `Appareils enregistrés (${selectedDevices.length})`,
                          `Registered devices (${selectedDevices.length})`
                        )}
                      </span>
                    </div>
                    {deviceNotice ? (
                      <div
                        role={deviceNotice.tone === 'err' ? 'alert' : 'status'}
                        className={`rounded-lg border px-3 py-2 text-xs ${
                          deviceNotice.tone === 'ok'
                            ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#166534]'
                            : 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
                        }`}
                      >
                        {deviceNotice.text}
                      </div>
                    ) : null}
                    {devicesError ? (
                      <p className="text-xs text-[#92400E]">{devicesError}</p>
                    ) : selectedDevices.length === 0 ? (
                      <p className="text-xs text-[#64748B]">
                        {t('Aucun appareil enregistré pour ce compte.', 'No devices registered for this account.')}
                      </p>
                    ) : (
                      <ul className="space-y-2">
                        {selectedDevices.map((dev) => (
                          <li
                            key={dev.id}
                            className="rounded-lg border border-[#E2E7F0] bg-[#F8FAFD] px-3 py-2 text-xs space-y-1.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-medium text-[#0B162C] truncate">
                                {dev.deviceLabel}
                              </span>
                              <StatusText
                                tone={dev.isActive ? 'success' : 'neutral'}
                                label={dev.isActive ? t('Actif', 'Active') : t('Révoqué', 'Revoked')}
                              />
                            </div>
                            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#64748B]">
                              <span className="font-mono">
                                {dev.lastSeenAt ? new Date(dev.lastSeenAt).toLocaleString(locale) : '—'}
                              </span>
                              {isSuperAdmin && dev.isActive ? (
                                confirmRevokeDeviceId === dev.id ? (
                                  <span className="inline-flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      disabled={revokingDeviceId === dev.id}
                                      onClick={() => handleRevokeDevice(dev.id)}
                                      className="rounded bg-[#991B1B] px-2 py-0.5 text-[10px] font-medium text-white cursor-pointer"
                                    >
                                      {t('Confirmer', 'Confirm')}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmRevokeDeviceId(null)}
                                      className="rounded border border-[#CBD3E1] bg-white px-2 py-0.5 text-[10px] text-[#475569] cursor-pointer"
                                    >
                                      {t('Annuler', 'Cancel')}
                                    </button>
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmRevokeDeviceId(dev.id)}
                                    className="rounded border border-[#FECACA] bg-white px-2 py-0.5 text-[10px] font-medium text-[#991B1B] hover:bg-[#FEF2F2] cursor-pointer"
                                  >
                                    {t('Révoquer', 'Revoke')}
                                  </button>
                                )
                              ) : null}
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </>
              )}

              {/* Account Status Safeguard (No role escalation possible) */}
              <div className="space-y-3 border-t border-[#EEF2F7] pt-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#0B162C]">
                  <ShieldAlert className="w-4 h-4 text-[#1D56EB]" aria-hidden="true" />
                  <span>{t('Gestion du statut du compte', 'Account status control')}</span>
                </div>

                {!canModifyAccountStatus(selected) ? (
                  <p className="text-xs text-[#64748B]">
                    {t(
                      'Vous ne pouvez pas modifier le statut de ce compte (protection du compte Fondateur, administrateurs et super_admin). L’attribution du rôle super_admin est strictement bloquée ici.',
                      'You cannot modify this account status (Founder, admin, and super_admin accounts are protected).'
                    )}
                  </p>
                ) : (
                  <>
                    <select
                      value={nextStatus}
                      onChange={(e) =>
                        setNextStatus(e.target.value as 'active' | 'restricted' | 'suspended')
                      }
                      className="w-full rounded-lg border border-[#CBD3E1] bg-white px-3 py-2 text-xs text-[#0B162C]"
                    >
                      <option value="active">{t('Actif', 'Active')}</option>
                      <option value="restricted">{t('Restreint', 'Restricted')}</option>
                      <option value="suspended">{t('Suspendu', 'Suspended')}</option>
                    </select>
                    {nextStatus !== 'active' ? (
                      <textarea
                        rows={2}
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        placeholder={t('Motif de la restriction...', 'Restriction reason...')}
                        className="w-full rounded-lg border border-[#CBD3E1] px-3 py-2 text-xs text-[#0B162C]"
                      />
                    ) : null}
                    {statusNotice ? (
                      <div
                        role={statusNotice.tone === 'err' ? 'alert' : 'status'}
                        className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-xs ${
                          statusNotice.tone === 'ok'
                            ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#166534]'
                            : 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
                        }`}
                      >
                        {statusNotice.tone === 'ok' ? (
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                        ) : (
                          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                        )}
                        <span>{statusNotice.text}</span>
                      </div>
                    ) : null}
                    <button
                      type="button"
                      disabled={savingStatus}
                      onClick={handleUpdateStatus}
                      className="w-full rounded-lg bg-[#1D56EB] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1746C4] disabled:opacity-50 cursor-pointer"
                    >
                      {t('Enregistrer le statut', 'Save status')}
                    </button>
                  </>
                )}
              </div>
            </aside>
          ) : null}
        </div>
      )}
    </AppShell>
  );
}
