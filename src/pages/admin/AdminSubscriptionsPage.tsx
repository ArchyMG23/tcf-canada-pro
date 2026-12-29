import { useCallback, useEffect, useState } from 'react';
import { CreditCard } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { EmptyState } from '../../components/shared/EmptyState';
import { ErrorState } from '../../components/shared/ErrorState';
import { StatusText } from '../../components/shared/StatusText';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { listCandidateSubscriptions } from '../../services/supabase/database';
import { SUBSCRIPTION_PLANS } from '../../config/constants';
import type { CandidateSubscription } from '../../types';

export function AdminSubscriptionsPage() {
  const { isConfigured, isAdmin } = useAuth();
  const { lang, t } = useLanguage();
  const [subscriptions, setSubscriptions] = useState<CandidateSubscription[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const locale = lang === 'fr' ? 'fr-FR' : 'en-CA';

  const loadSubscriptions = useCallback(async () => {
    if (!isConfigured || !isAdmin) return;
    setLoading(true);
    setLoadError(null);
    const res = await listCandidateSubscriptions();
    if (res.error) {
      setSubscriptions([]);
      setLoadError(res.error);
    } else {
      setSubscriptions(res.data ?? []);
    }
    setLoading(false);
  }, [isConfigured, isAdmin]);

  useEffect(() => {
    if (!isConfigured || !isAdmin) return;
    let mounted = true;
    setLoading(true);
    setLoadError(null);
    listCandidateSubscriptions().then((res) => {
      if (!mounted) return;
      if (res.error) {
        setSubscriptions([]);
        setLoadError(res.error);
      } else {
        setSubscriptions(res.data ?? []);
      }
      setLoading(false);
    });
    return () => {
      mounted = false;
    };
  }, [isConfigured, isAdmin]);

  function formatSubStatus(status: CandidateSubscription['status']): string {
    if (status === 'active') return t('Actif', 'Active');
    if (status === 'pending_payment') return t('En attente', 'Pending payment');
    if (status === 'expired') return t('Expiré', 'Expired');
    return t('Annulé', 'Cancelled');
  }

  return (
    <AppShell
      variant="admin"
      breadcrumb={t('Console d’administration / Abonnements', 'Administration Console / Billing')}
      sectionTitle={t('Abonnements', 'Subscriptions')}
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {SUBSCRIPTION_PLANS.map((plan) => (
          <div key={plan.code} className="rounded-xl border border-[#E2E7F0] bg-white p-5">
            <div className="flex items-center justify-between text-xs text-[#64748B]">
              <span className="font-semibold text-[#0B162C]">{plan.name}</span>
              <span>{plan.durationLabel}</span>
            </div>
            <div className="mt-2 font-mono tabular-nums text-xl font-semibold text-[#0B162C]">
              {plan.priceFormatted}
            </div>
          </div>
        ))}
      </div>

      {loading ? (
        <div className="h-40 animate-pulse rounded-xl bg-[#E8ECF3]" />
      ) : loadError ? (
        <ErrorState
          title={t(
            'Impossible de charger les abonnements',
            'Unable to load subscriptions'
          )}
          message={loadError}
          onRetry={loadSubscriptions}
          retrying={loading}
        />
      ) : subscriptions.length === 0 ? (
        <EmptyState
          icon={CreditCard}
          title={t('Aucun abonnement enregistré', 'No subscription records found')}
          description={t(
            'Les activations vérifiées et les références en attente apparaîtront ici dès que le service de paiement et la base de données seront reliés.',
            'Verified candidate subscription activations and pending payment references will be listed here.'
          )}
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-[#E2E7F0] bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E2E7F0] bg-[#F8FAFD] text-xs font-medium text-[#475569]">
              <tr>
                <th className="px-5 py-3">{t('Identifiant', 'User ID')}</th>
                <th className="px-5 py-3">{t('Offre', 'Plan')}</th>
                <th className="px-5 py-3">{t('Statut', 'Status')}</th>
                <th className="px-5 py-3">{t('Expiration', 'Expires')}</th>
                <th className="px-5 py-3">{t('Vérifié le', 'Server Verified')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF2F7]">
              {subscriptions.map((sub) => (
                <tr key={sub.id}>
                  <td className="px-5 py-3 font-mono text-xs text-[#475569]">
                    {sub.userId.slice(0, 8)}...
                  </td>
                  <td className="px-5 py-3 font-semibold text-[#0B162C]">{sub.planCode}</td>
                  <td className="px-5 py-3">
                    <StatusText
                      tone={sub.status === 'active' ? 'success' : 'warning'}
                      label={formatSubStatus(sub.status)}
                    />
                  </td>
                  <td className="px-5 py-3 font-mono text-xs text-[#475569]">
                    {sub.expiresAt ? new Date(sub.expiresAt).toLocaleDateString(locale) : '—'}
                  </td>
                  <td className="px-5 py-3 font-mono text-xs text-[#475569]">
                    {sub.serverVerifiedAt
                      ? new Date(sub.serverVerifiedAt).toLocaleString(locale)
                      : t('En attente', 'Pending')}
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
