import { useCallback, useEffect, useState } from 'react';
import { CreditCard, Info } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { EmptyState } from '../../components/shared/EmptyState';
import { ErrorState } from '../../components/shared/ErrorState';
import { StatusText } from '../../components/shared/StatusText';
import { SUBSCRIPTION_PLANS } from '../../config/constants';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { listCandidateSubscriptions } from '../../services/supabase/database';
import type { CandidateSubscription } from '../../types';

export function SubscriptionsPage() {
  const { user, isConfigured } = useAuth();
  const { lang, t } = useLanguage();
  const [subscriptions, setSubscriptions] = useState<CandidateSubscription[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const locale = lang === 'fr' ? 'fr-FR' : 'en-CA';

  const loadSubscriptions = useCallback(async () => {
    if (!isConfigured || !user) return;
    setLoading(true);
    setLoadError(null);
    const res = await listCandidateSubscriptions(user.id);
    if (res.error) {
      setSubscriptions([]);
      setLoadError(res.error);
    } else {
      setSubscriptions(res.data ?? []);
    }
    setLoading(false);
  }, [isConfigured, user]);

  useEffect(() => {
    if (!isConfigured || !user) return;
    let active = true;
    setLoading(true);
    setLoadError(null);
    listCandidateSubscriptions(user.id).then((res) => {
      if (!active) return;
      if (res.error) {
        setSubscriptions([]);
        setLoadError(res.error);
      } else {
        setSubscriptions(res.data ?? []);
      }
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [isConfigured, user]);

  const activeSubscription = subscriptions.find((sub) => sub.status === 'active') ?? null;

  function formatSubStatus(status: CandidateSubscription['status']): string {
    if (status === 'active') return t('Actif', 'Active');
    if (status === 'pending_payment') return t('En attente', 'Pending payment');
    if (status === 'expired') return t('Expiré', 'Expired');
    return t('Annulé', 'Cancelled');
  }

  return (
    <AppShell
      variant="candidate"
      breadcrumb={t('Espace candidat / Abonnements', 'Candidate Space / Billing')}
      sectionTitle={t('Abonnements', 'Subscriptions')}
    >
      {/* Current Subscription Status */}
      <section className="rounded-xl border border-[#E2E7F0] bg-white p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="text-xs font-medium text-[#64748B]">
              {t('État actuel de votre abonnement', 'Current Subscription Status')}
            </div>
            <h2 className="mt-1 font-display text-lg font-semibold text-[#0B162C]">
              {loading
                ? t('Chargement de votre abonnement…', 'Loading subscription...')
                : loadError
                  ? t('Statut d’abonnement indisponible', 'Subscription status unavailable')
                  : activeSubscription
                    ? t(
                        `Offre ${activeSubscription.planCode} active`,
                        `${activeSubscription.planCode} plan active`
                      )
                    : t('Aucun abonnement actif', 'No active subscription')}
            </h2>
          </div>
          <StatusText
            tone={
              loading
                ? 'info'
                : loadError
                  ? 'warning'
                  : activeSubscription
                    ? 'success'
                    : 'neutral'
            }
            label={
              loading
                ? t('Chargement', 'Loading')
                : loadError
                  ? t('Erreur', 'Error')
                  : activeSubscription
                    ? t('Actif', 'Active')
                    : t('Inactif', 'Inactive')
            }
          />
        </div>

        {activeSubscription?.expiresAt ? (
          <p className="mt-2 text-xs text-[#475569]">
            {t('Valide jusqu’au ', 'Valid until ')}
            <span className="font-mono">
              {new Date(activeSubscription.expiresAt).toLocaleDateString(locale)}
            </span>
          </p>
        ) : (
          <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-[#CBD3E1] bg-[#F8FAFD] px-4 py-3 text-xs text-[#334155]">
            <Info className="w-4 h-4 shrink-0 text-[#2563EB] mt-0.5" aria-hidden="true" />
            <p>
              {t(
                'Le paiement en ligne et l’activation automatique des offres ne sont pas encore activés. Ils seront disponibles lors d’une prochaine étape après le choix du prestataire de paiement. Aucune demande de paiement ni activation automatique ne peut avoir lieu depuis cette page.',
                'Online payment processing and automatic plan activation are not implemented yet and will be available in a future phase once a payment provider is selected. No payment requests or automatic activations can occur from this interface.'
              )}
            </p>
          </div>
        )}
      </section>

      {/* Plan Catalog (read-only consultation — no fake payment buttons) */}
      <section className="space-y-3">
        <h2 className="font-display text-base font-semibold text-[#0B162C]">
          {t('Offres disponibles (consultation)', 'Available Plans (Reference)')}
        </h2>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {SUBSCRIPTION_PLANS.map((plan) => (
            <div
              key={plan.code}
              className="flex flex-col justify-between rounded-xl border border-[#E2E7F0] bg-white p-6"
            >
              <div>
                <div className="flex items-baseline justify-between">
                  <h3 className="font-display text-lg font-bold text-[#0B162C]">{plan.name}</h3>
                  <span className="text-xs text-[#64748B]">{plan.durationLabel}</span>
                </div>
                <div className="mt-3 font-mono tabular-nums text-3xl font-semibold text-[#0B162C]">
                  {plan.priceFormatted}
                </div>
                <p className="mt-3 text-sm text-[#475569] leading-relaxed">{plan.description}</p>
              </div>
              <div className="mt-5 pt-4 border-t border-[#EEF2F7] text-xs text-[#475569] space-y-1.5">
                <div>
                  {t('Épreuves incluses : ', 'Modules: ')}
                  {plan.includedModules.join(', ')}
                </div>
                <div>{t('Appareils actifs : maximum 2', 'Active devices: Maximum 2')}</div>
                <div className="text-[#64748B]">
                  {t('Paiement en ligne non activé pour le moment', 'Online payment activation pending')}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Subscription History */}
      <section className="space-y-3">
        <h2 className="font-display text-base font-semibold text-[#0B162C]">
          {t('Historique des abonnements', 'Subscription History')}
        </h2>
        {loading ? (
          <div className="h-32 animate-pulse rounded-xl bg-[#E8ECF3]" />
        ) : loadError ? (
          <ErrorState
            title={t(
              'Impossible de charger vos abonnements',
              'Unable to load your subscriptions'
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
              'L’historique de vos abonnements apparaîtra ici dès qu’une offre sera enregistrée sur votre compte.',
              'Your subscription history will appear here once recorded on your account.'
            )}
          />
        ) : (
          <div className="overflow-x-auto rounded-xl border border-[#E2E7F0] bg-white">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E2E7F0] bg-[#F8FAFD] text-xs font-medium text-[#475569]">
                <tr>
                  <th className="px-5 py-3">{t('Offre', 'Plan')}</th>
                  <th className="px-5 py-3">{t('Statut', 'Status')}</th>
                  <th className="px-5 py-3">{t('Début', 'Start Date')}</th>
                  <th className="px-5 py-3">{t('Expiration', 'Expiration')}</th>
                  <th className="px-5 py-3">{t('Référence', 'Payment Ref')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2F7]">
                {subscriptions.map((sub) => (
                  <tr key={sub.id}>
                    <td className="px-5 py-3 font-semibold text-[#0B162C]">{sub.planCode}</td>
                    <td className="px-5 py-3">
                      <StatusText
                        tone={
                          sub.status === 'active'
                            ? 'success'
                            : sub.status === 'pending_payment'
                              ? 'warning'
                              : 'neutral'
                        }
                        label={formatSubStatus(sub.status)}
                      />
                    </td>
                    <td className="px-5 py-3 font-mono text-xs text-[#475569]">
                      {sub.startedAt ? new Date(sub.startedAt).toLocaleDateString(locale) : '—'}
                    </td>
                    <td className="px-5 py-3 font-mono text-xs text-[#475569]">
                      {sub.expiresAt ? new Date(sub.expiresAt).toLocaleDateString(locale) : '—'}
                    </td>
                    <td className="px-5 py-3 font-mono text-xs text-[#475569]">
                      {sub.paymentReference || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </AppShell>
  );
}
