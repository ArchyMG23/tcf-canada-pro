import { useCallback, useEffect, useState } from 'react';
import { CreditCard, ReceiptText } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { EmptyState } from '../../components/shared/EmptyState';
import { ErrorState } from '../../components/shared/ErrorState';
import { StatusText } from '../../components/shared/StatusText';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import {
  listCandidateSubscriptions,
  listPaymentTransactions,
  listSubscriptionPlans,
} from '../../services/supabase/database';
import type { CandidateSubscription, PaymentTransaction } from '../../types';

interface LivePlan {
  id: string;
  name: string;
  slug: string;
  price: number;
  currency: string;
  durationDays: number;
  description: string | null;
  isActive: boolean;
}

export function AdminSubscriptionsPage() {
  const { isConfigured, isAdmin } = useAuth();
  const { lang, t } = useLanguage();
  const [tab, setTab] = useState<'subscriptions' | 'transactions'>('subscriptions');
  const [plans, setPlans] = useState<LivePlan[]>([]);
  const [subscriptions, setSubscriptions] = useState<CandidateSubscription[]>([]);
  const [transactions, setTransactions] = useState<PaymentTransaction[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const locale = lang === 'fr' ? 'fr-FR' : 'en-CA';

  const loadData = useCallback(async () => {
    if (!isConfigured || !isAdmin) return;
    setLoading(true);
    setLoadError(null);
    const [plansRes, subsRes, txRes] = await Promise.all([
      listSubscriptionPlans(),
      listCandidateSubscriptions(),
      listPaymentTransactions(),
    ]);
    if (plansRes.error) setPlans([]);
    else setPlans(plansRes.data ?? []);
    if (subsRes.error) setSubscriptions([]);
    else setSubscriptions(subsRes.data ?? []);
    if (txRes.error) setTransactions([]);
    else setTransactions(txRes.data ?? []);
    const firstErr = plansRes.error || subsRes.error || txRes.error;
    if (firstErr) setLoadError(firstErr);
    setLoading(false);
  }, [isConfigured, isAdmin]);

  useEffect(() => {
    loadData();
  }, [loadData]);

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
      sectionTitle={t('Abonnements et transactions', 'Subscriptions & Transactions')}
      action={
        <div className="flex items-center gap-1 rounded-lg bg-[#F1F5F9] p-1">
          <button
            type="button"
            onClick={() => setTab('subscriptions')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
              tab === 'subscriptions' ? 'bg-white text-[#0B162C] shadow-xs' : 'text-[#475569]'
            }`}
          >
            {t('Abonnements', 'Subscriptions')}
          </button>
          <button
            type="button"
            onClick={() => setTab('transactions')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
              tab === 'transactions' ? 'bg-white text-[#0B162C] shadow-xs' : 'text-[#475569]'
            }`}
          >
            {t('Transactions', 'Transactions')}
          </button>
        </div>
      }
    >
      {/* Live Plans from Supabase */}
      {plans.length > 0 ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {plans.map((plan) => (
            <div key={plan.id} className="rounded-xl border border-[#E2E7F0] bg-white p-5">
              <div className="flex items-center justify-between text-xs text-[#64748B]">
                <span className="font-semibold text-[#0B162C]">{plan.name}</span>
                <span>
                  {plan.durationDays} {t('jours', 'days')}
                </span>
              </div>
              <div className="mt-2 font-mono tabular-nums text-xl font-semibold text-[#0B162C]">
                {plan.price.toLocaleString(locale)} {plan.currency}
              </div>
              <div className="mt-1.5">
                <StatusText
                  tone={plan.isActive ? 'success' : 'neutral'}
                  label={plan.isActive ? t('Forfait actif', 'Active plan') : t('Inactif', 'Inactive')}
                />
              </div>
            </div>
          ))}
        </div>
      ) : !loading && !loadError ? (
        <div className="rounded-xl border border-[#E2E7F0] bg-white p-4 text-xs text-[#64748B]">
          {t(
            'Aucun forfait chargé depuis subscription_plans.',
            'No plans loaded from subscription_plans.'
          )}
        </div>
      ) : null}

      <div className="rounded-lg border border-[#E2E7F0] bg-[#F8FAFD] px-4 py-2.5 text-xs text-[#475569]">
        {t(
          'Consultation en lecture seule : aucun paiement n’est simulé et aucune activation automatique n’est déclenchée depuis cette interface.',
          'Read-only view: no payment is simulated and no automatic activation is triggered from this interface.'
        )}
      </div>

      {loading ? (
        <div className="h-40 animate-pulse rounded-xl bg-[#E8ECF3]" />
      ) : loadError ? (
        <ErrorState
          title={t(
            'Impossible de charger les données d’abonnement',
            'Unable to load subscription data'
          )}
          message={loadError}
          onRetry={loadData}
          retrying={loading}
        />
      ) : tab === 'subscriptions' ? (
        subscriptions.length === 0 ? (
          <EmptyState
            icon={CreditCard}
            title={t('Aucun abonnement enregistré', 'No subscription records found')}
            description={t(
              'Les abonnements enregistrés dans Supabase s’afficheront ici.',
              'Subscription records stored in Supabase will be listed here.'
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
                  <th className="px-5 py-3">{t('Début', 'Started')}</th>
                  <th className="px-5 py-3">{t('Expiration', 'Expires')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2F7]">
                {subscriptions.map((sub) => (
                  <tr key={sub.id}>
                    <td className="px-5 py-3 font-mono text-xs text-[#475569]">
                      {sub.userId.slice(0, 8)}...
                    </td>
                    <td className="px-5 py-3 font-semibold text-[#0B162C]">
                      {sub.planName || sub.planCode}
                    </td>
                    <td className="px-5 py-3">
                      <StatusText
                        tone={sub.status === 'active' ? 'success' : 'warning'}
                        label={formatSubStatus(sub.status)}
                      />
                    </td>
                    <td className="px-5 py-3 font-mono text-xs text-[#475569]">
                      {sub.startedAt ? new Date(sub.startedAt).toLocaleDateString(locale) : '—'}
                    </td>
                    <td className="px-5 py-3 font-mono text-xs text-[#475569]">
                      {sub.expiresAt ? new Date(sub.expiresAt).toLocaleDateString(locale) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : transactions.length === 0 ? (
        <EmptyState
          icon={ReceiptText}
          title={t('Aucune transaction enregistrée', 'No payment transactions recorded')}
          description={t(
            'L’historique des transactions vérifiées côté serveur apparaîtra ici dès que le prestataire de paiement sera actif.',
            'Server-verified payment transaction history will appear here once a payment provider is active.'
          )}
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-[#E2E7F0] bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E2E7F0] bg-[#F8FAFD] text-xs font-medium text-[#475569]">
              <tr>
                <th className="px-5 py-3">{t('Référence', 'Reference')}</th>
                <th className="px-5 py-3">{t('Prestataire', 'Provider')}</th>
                <th className="px-5 py-3 text-right">{t('Montant', 'Amount')}</th>
                <th className="px-5 py-3">{t('Statut', 'Status')}</th>
                <th className="px-5 py-3">{t('Date', 'Date')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF2F7]">
              {transactions.map((tx) => (
                <tr key={tx.id}>
                  <td className="px-5 py-3 font-mono text-xs text-[#0B162C]">
                    {tx.providerTransactionId || `${tx.id.slice(0, 8)}...`}
                  </td>
                  <td className="px-5 py-3 text-xs text-[#475569]">
                    {tx.provider || '—'}
                    {tx.paymentMethod ? ` · ${tx.paymentMethod}` : ''}
                  </td>
                  <td className="px-5 py-3 text-right font-mono tabular-nums text-[#0B162C]">
                    {tx.amount.toLocaleString(locale)} {tx.currency}
                  </td>
                  <td className="px-5 py-3">
                    <StatusText
                      tone={tx.status === 'confirmed' || tx.status === 'paid' ? 'success' : 'warning'}
                      label={tx.status || '—'}
                    />
                  </td>
                  <td className="px-5 py-3 font-mono text-xs text-[#64748B]">
                    {new Date(tx.createdAt).toLocaleString(locale)}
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
