import { useCallback, useEffect, useState } from 'react';
import { CreditCard, Info } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { EmptyState } from '../../components/shared/EmptyState';
import { ErrorState } from '../../components/shared/ErrorState';
import { StatusText } from '../../components/shared/StatusText';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import {
  isSubscriptionCurrentlyActive,
  listCandidateSubscriptions,
  listSubscriptionPlans,
} from '../../services/supabase/database';
import type { CandidateSubscription } from '../../types';

interface RemotePlanRow {
  id: string;
  name: string;
  slug: string;
  price: number;
  currency: string;
  durationDays: number;
  description: string | null;
  isActive: boolean;
}

export function SubscriptionsPage() {
  const { user, isConfigured } = useAuth();
  const { lang, t } = useLanguage();
  const [plans, setPlans] = useState<RemotePlanRow[]>([]);
  const [plansLoading, setPlansLoading] = useState(false);
  const [plansError, setPlansError] = useState<string | null>(null);
  const [subscriptions, setSubscriptions] = useState<CandidateSubscription[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const locale = lang === 'fr' ? 'fr-FR' : 'en-CA';

  const loadPlans = useCallback(async () => {
    if (!isConfigured) return;
    setPlansLoading(true);
    setPlansError(null);
    const res = await listSubscriptionPlans();
    if (res.error) {
      setPlans([]);
      setPlansError(res.error);
    } else {
      setPlans((res.data ?? []).filter((p) => p.isActive));
    }
    setPlansLoading(false);
  }, [isConfigured]);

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
    if (!isConfigured) return;
    let active = true;
    setPlansLoading(true);
    setPlansError(null);
    listSubscriptionPlans().then((res) => {
      if (!active) return;
      if (res.error) {
        setPlans([]);
        setPlansError(res.error);
      } else {
        setPlans((res.data ?? []).filter((p) => p.isActive));
      }
      setPlansLoading(false);
    });
    return () => {
      active = false;
    };
  }, [isConfigured]);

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

  const activeSubscription =
    subscriptions.find((sub) => isSubscriptionCurrentlyActive(sub)) ?? null;

  function formatSubStatus(sub: CandidateSubscription): string {
    if (sub.status === 'active' && !isSubscriptionCurrentlyActive(sub)) {
      return t('Expiré', 'Expired');
    }
    if (sub.status === 'active') return t('Actif', 'Active');
    if (sub.status === 'pending_payment') return t('En attente', 'Pending payment');
    if (sub.status === 'expired') return t('Expiré', 'Expired');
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

      {/* Plan Catalog (loaded live from Supabase subscription_plans — read-only) */}
      <section className="space-y-3">
        <h2 className="font-display text-base font-semibold text-[#0B162C]">
          {t('Offres disponibles (consultation)', 'Available Plans (Reference)')}
        </h2>
        {plansLoading ? (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {[0, 1, 2].map((k) => (
              <div key={k} className="h-48 animate-pulse rounded-xl bg-[#E8ECF3]" />
            ))}
          </div>
        ) : plansError ? (
          <ErrorState
            title={t(
              'Impossible de charger les forfaits',
              'Unable to load subscription plans'
            )}
            message={plansError}
            onRetry={loadPlans}
            retrying={plansLoading}
          />
        ) : plans.length === 0 ? (
          <EmptyState
            icon={CreditCard}
            title={t('Aucun forfait actif disponible', 'No active plans available')}
            description={t(
              'Les offres actives enregistrées dans la base de données apparaîtront ici.',
              'Active subscription plans stored in the database will appear here.'
            )}
          />
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {plans.map((plan) => (
              <div
                key={plan.id}
                className="flex flex-col justify-between rounded-xl border border-[#E2E7F0] bg-white p-6"
              >
                <div>
                  <div className="flex items-baseline justify-between">
                    <h3 className="font-display text-lg font-bold text-[#0B162C]">{plan.name}</h3>
                    <span className="text-xs text-[#64748B]">
                      {plan.durationDays} {t('jours', 'days')}
                    </span>
                  </div>
                  <div className="mt-3 font-mono tabular-nums text-3xl font-semibold text-[#0B162C]">
                    {plan.price.toLocaleString(locale)} {plan.currency}
                  </div>
                  <p className="mt-3 text-sm text-[#475569] leading-relaxed">
                    {plan.description ||
                      t(
                        'Accès complet aux quatre épreuves publiées (CO, CE, EO et EE) pendant la durée de la formule.',
                        'Full access to all four published modules (CO, CE, EO, and EE) for the plan duration.'
                      )}
                  </p>
                </div>
                <div className="mt-5 pt-4 border-t border-[#EEF2F7] text-xs text-[#475569] space-y-1.5">
                  <div>{t('Épreuves incluses : CO, CE, EO, EE', 'Modules: CO, CE, EO, EE')}</div>
                  <div>{t('Appareils actifs : maximum 2', 'Active devices: Maximum 2')}</div>
                  <div className="text-[#64748B]">
                    {t('Paiement en ligne non activé pour le moment', 'Online payment activation pending')}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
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
                          isSubscriptionCurrentlyActive(sub)
                            ? 'success'
                            : sub.status === 'pending_payment'
                              ? 'warning'
                              : 'neutral'
                        }
                        label={formatSubStatus(sub)}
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
