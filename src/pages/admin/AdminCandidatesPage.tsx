import { useCallback, useEffect, useState } from 'react';
import { Users, Search } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { EmptyState } from '../../components/shared/EmptyState';
import { ErrorState } from '../../components/shared/ErrorState';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { listAllProfiles } from '../../services/supabase/database';
import type { UserProfile } from '../../types';

export function AdminCandidatesPage() {
  const { isConfigured, isAdmin } = useAuth();
  const { lang, t } = useLanguage();
  const [profiles, setProfiles] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  const locale = lang === 'fr' ? 'fr-FR' : 'en-CA';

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
    if (!isConfigured || !isAdmin) return;
    let mounted = true;
    setLoading(true);
    setLoadError(null);
    listAllProfiles().then((res) => {
      if (!mounted) return;
      if (res.error) {
        setProfiles([]);
        setLoadError(res.error);
      } else {
        setProfiles(res.data ?? []);
      }
      setLoading(false);
    });
    return () => {
      mounted = false;
    };
  }, [isConfigured, isAdmin]);

  const filtered = profiles.filter((p) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      p.email.toLowerCase().includes(q) || (p.fullName || '').toLowerCase().includes(q)
    );
  });

  function formatRole(role: UserProfile['role']): string {
    if (role === 'super_admin') return t('Super administrateur', 'Super admin');
    if (role === 'admin') return t('Administrateur', 'Admin');
    return t('Candidat', 'Candidate');
  }

  return (
    <AppShell
      variant="admin"
      breadcrumb={t('Console d’administration / Comptes', 'Administration Console / Accounts')}
      sectionTitle={t('Comptes candidats', 'Candidate Accounts')}
    >
      <div className="relative max-w-md">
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
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Users}
          title={t('Aucun compte candidat chargé', 'No candidate accounts loaded')}
          description={t(
            'Les profils candidats enregistrés dans la base de données s’afficheront ici pour les administrateurs autorisés. Aucun compte fictif n’est créé.',
            'Registered candidate profiles stored in the database will appear here for authorized administrators. No placeholder accounts are seeded.'
          )}
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-[#E2E7F0] bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E2E7F0] bg-[#F8FAFD] text-xs font-medium text-[#475569]">
              <tr>
                <th className="px-5 py-3">{t('Nom', 'Name')}</th>
                <th className="px-5 py-3">{t('Courriel', 'Email')}</th>
                <th className="px-5 py-3">{t('Rôle', 'Role')}</th>
                <th className="px-5 py-3 text-right">{t('Objectif NCLC', 'Target NCLC')}</th>
                <th className="px-5 py-3">{t('Inscription', 'Registered')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF2F7]">
              {filtered.map((user) => (
                <tr key={user.id}>
                  <td className="px-5 py-3 font-medium text-[#0B162C]">
                    {user.fullName || '—'}
                  </td>
                  <td className="px-5 py-3 text-[#334155]">{user.email}</td>
                  <td className="px-5 py-3 text-xs text-[#475569]">{formatRole(user.role)}</td>
                  <td className="px-5 py-3 text-right font-mono tabular-nums text-[#0B162C]">
                    {user.targetNclc ? `NCLC ${user.targetNclc}` : '—'}
                  </td>
                  <td className="px-5 py-3 font-mono text-xs text-[#64748B]">
                    {user.createdAt ? new Date(user.createdAt).toLocaleDateString(locale) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AppShell>
  );
}
