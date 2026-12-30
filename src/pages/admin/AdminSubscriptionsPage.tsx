import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  CreditCard,
  ReceiptText,
  Pencil,
  CheckCircle2,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
} from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { EmptyState } from '../../components/shared/EmptyState';
import { ErrorState } from '../../components/shared/ErrorState';
import { StatusText } from '../../components/shared/StatusText';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { manageSubscriptionApi, updateSubscriptionPlanApi } from '../../services/api/serverApi';
import {
  isSubscriptionCurrentlyActive,
  listAllProfiles,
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

const PAGE_SIZE = 15;

export function AdminSubscriptionsPage() {
  const { isConfigured, isAdmin, isSuperAdmin, session } = useAuth();
  const { lang, t } = useLanguage();
  const [tab, setTab] = useState<'subscriptions' | 'transactions'>('subscriptions');
  const [plans, setPlans] = useState<LivePlan[]>([]);
  const [subscriptions, setSubscriptions] = useState<CandidateSubscription[]>([]);
  const [transactions, setTransactions] = useState<PaymentTransaction[]>([]);
  const [emailByUserId, setEmailByUserId] = useState<Map<string, string>>(new Map());
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState<'ALL' | 'active' | 'pending_payment' | 'expired' | 'cancelled'>('ALL');
  const [subPage, setSubPage] = useState(1);
  const [txPage, setTxPage] = useState(1);

  // Super Admin plan editor
  const [editingPlan, setEditingPlan] = useState<LivePlan | null>(null);
  const [planPrice, setPlanPrice] = useState('');
  const [planDays, setPlanDays] = useState('');
  const [planDesc, setPlanDesc] = useState('');
  const [planActive, setPlanActive] = useState(true);
  const [planBusy, setPlanBusy] = useState(false);

  // Super Admin manual subscription action
  const [selectedSub, setSelectedSub] = useState<CandidateSubscription | null>(null);
  const [subAction, setSubAction] = useState<'extend' | 'expire' | 'cancel'>('extend');
  const [extendDays, setExtendDays] = useState('30');
  const [actionReason, setActionReason] = useState('');
  const [subBusy, setSubBusy] = useState(false);

  const [notice, setNotice] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);

  const locale = lang === 'fr' ? 'fr-FR' : 'en-CA';
  const accessToken = session?.access_token ?? null;

  const loadData = useCallback(async () => {
    if (!isConfigured || !isAdmin) return;
    setLoading(true);
    setLoadError(null);
    const [plansRes, subsRes, txRes, profRes] = await Promise.all([
      listSubscriptionPlans(),
      listCandidateSubscriptions(),
      listPaymentTransactions(),
      listAllProfiles(),
    ]);
    if (plansRes.error) setPlans([]);
    else setPlans(plansRes.data ?? []);
    if (subsRes.error) setSubscriptions([]);
    else setSubscriptions(subsRes.data ?? []);
    if (txRes.error) setTransactions([]);
    else setTransactions(txRes.data ?? []);
    const eMap = new Map<string, string>();
    for (const p of profRes.data ?? []) eMap.set(p.id, p.email);
    setEmailByUserId(eMap);

    const firstErr = plansRes.error || subsRes.error || txRes.error;
    if (firstErr) setLoadError(firstErr);
    setLoading(false);
  }, [isConfigured, isAdmin]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    setSubPage(1);
  }, [statusFilter]);

  const revenueSummary = useMemo(() => {
    const byCurrency = new Map<string, number>();
    let confirmedCount = 0;
    for (const tx of transactions) {
      if (tx.status === 'confirmed' || tx.status === 'paid' || tx.status === 'succeeded') {
        confirmedCount += 1;
        byCurrency.set(tx.currency, (byCurrency.get(tx.currency) ?? 0) + tx.amount);
      }
    }
    return { confirmedCount, entries: Array.from(byCurrency.entries()) };
  }, [transactions]);

  const filteredSubs = useMemo(() => {
    if (statusFilter === 'ALL') return subscriptions;
    return subscriptions.filter((s) => s.status === statusFilter);
  }, [subscriptions, statusFilter]);

  const totalSubPages = Math.max(1, Math.ceil(filteredSubs.length / PAGE_SIZE));
  const pagedSubs = filteredSubs.slice((subPage - 1) * PAGE_SIZE, subPage * PAGE_SIZE);

  const totalTxPages = Math.max(1, Math.ceil(transactions.length / PAGE_SIZE));
  const pagedTx = transactions.slice((txPage - 1) * PAGE_SIZE, txPage * PAGE_SIZE);

  function openPlanEditor(plan: LivePlan) {
    setNotice(null);
    setEditingPlan(plan);
    setPlanPrice(String(plan.price));
    setPlanDays(String(plan.durationDays));
    setPlanDesc(plan.description || '');
    setPlanActive(plan.isActive);
  }

  async function handleSavePlan(e: FormEvent) {
    e.preventDefault();
    if (!editingPlan || !isSuperAdmin) return;
    const priceNum = Number(planPrice);
    const daysNum = Number(planDays);
    if (!Number.isFinite(priceNum) || priceNum < 0 || !Number.isInteger(daysNum) || daysNum < 1) {
      setNotice({
        tone: 'err',
        text: t('Veuillez saisir un prix et une durée valides.', 'Please enter a valid price and duration.'),
      });
      return;
    }
    setPlanBusy(true);
    setNotice(null);
    const res = await updateSubscriptionPlanApi(accessToken, {
      planId: editingPlan.id,
      price: priceNum,
      durationDays: daysNum,
      description: planDesc.trim() || null,
      isActive: planActive,
    });
    setPlanBusy(false);
    if (res.error) {
      setNotice({ tone: 'err', text: res.error });
      return;
    }
    setEditingPlan(null);
    setNotice({
      tone: 'ok',
      text: t('Forfait mis à jour et journalisé.', 'Plan updated and audited.'),
    });
    await loadData();
  }

  async function handleManageSub(e: FormEvent) {
    e.preventDefault();
    if (!selectedSub || !isSuperAdmin) return;
    const daysNum = Number(extendDays);
    if (subAction === 'extend' && (!Number.isInteger(daysNum) || daysNum < 1 || daysNum > 365)) {
      setNotice({
        tone: 'err',
        text: t('La prolongation doit être comprise entre 1 et 365 jours.', 'Extension must be between 1 and 365 days.'),
      });
      return;
    }
    setSubBusy(true);
    setNotice(null);
    const res = await manageSubscriptionApi(accessToken, {
      subscriptionId: selectedSub.id,
      action: subAction,
      extendDays: subAction === 'extend' ? daysNum : undefined,
      reason: actionReason.trim() || undefined,
    });
    setSubBusy(false);
    if (res.error) {
      setNotice({ tone: 'err', text: res.error });
      return;
    }
    setSelectedSub(null);
    setActionReason('');
    setNotice({
      tone: 'ok',
      text: t('Abonnement mis à jour et journalisé.', 'Subscription updated and audited.'),
    });
    await loadData();
  }

  function formatSubStatus(sub: CandidateSubscription): {
    label: string;
    tone: 'success' | 'warning' | 'neutral';
  } {
    if (sub.status === 'active' && !isSubscriptionCurrentlyActive(sub)) {
      return { label: t('Actif (expiré)', 'Active (past due)'), tone: 'warning' };
    }
    if (sub.status === 'active') return { label: t('Actif', 'Active'), tone: 'success' };
    if (sub.status === 'pending_payment') return { label: t('En attente', 'Pending payment'), tone: 'warning' };
    if (sub.status === 'expired') return { label: t('Expiré', 'Expired'), tone: 'neutral' };
    return { label: t('Annulé', 'Cancelled'), tone: 'neutral' };
  }

  return (
    <AppShell
      variant="admin"
      breadcrumb={t('Console d’administration / Abonnements', 'Administration Console / Billing')}
      sectionTitle={t('Abonnements et transactions', 'Subscriptions & Transactions')}
      action={
        <div className="flex items-center gap-2">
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
          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD3E1] bg-white px-3 py-1.5 text-xs font-medium text-[#0B162C] hover:bg-[#F4F6FA] disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>{t('Actualiser', 'Refresh')}</span>
          </button>
        </div>
      }
    >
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

      {/* Confirmed Revenue Summary */}
      <div className="rounded-xl border border-[#E2E7F0] bg-white p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-xs font-medium text-[#64748B]">
            {t('Revenus confirmés (transactions réelles)', 'Confirmed revenue (real transactions)')}
          </div>
          <div className="mt-1 font-mono tabular-nums text-xl font-semibold text-[#0B162C]">
            {revenueSummary.entries.length === 0
              ? '0'
              : revenueSummary.entries
                  .map(([curr, amt]) => `${amt.toLocaleString(locale)} ${curr}`)
                  .join(' · ')}
          </div>
        </div>
        <div className="text-xs text-[#64748B]">
          {t(
            `${revenueSummary.confirmedCount} confirmée(s) sur ${transactions.length} transaction(s)`,
            `${revenueSummary.confirmedCount} confirmed out of ${transactions.length} transaction(s)`
          )}
        </div>
      </div>

      {/* Live Plans from Supabase */}
      {plans.length > 0 ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {plans.map((plan) => (
            <div key={plan.id} className="rounded-xl border border-[#E2E7F0] bg-white p-5 space-y-2">
              <div className="flex items-center justify-between text-xs text-[#64748B]">
                <span className="font-semibold text-[#0B162C]">{plan.name}</span>
                <span>
                  {plan.durationDays} {t('jours', 'days')}
                </span>
              </div>
              <div className="font-mono tabular-nums text-xl font-semibold text-[#0B162C]">
                {plan.price.toLocaleString(locale)} {plan.currency}
              </div>
              {plan.description ? (
                <p className="text-[11px] text-[#64748B] line-clamp-2">{plan.description}</p>
              ) : null}
              <div className="flex items-center justify-between pt-1">
                <StatusText
                  tone={plan.isActive ? 'success' : 'neutral'}
                  label={plan.isActive ? t('Forfait actif', 'Active plan') : t('Inactif', 'Inactive')}
                />
                {isSuperAdmin ? (
                  <button
                    type="button"
                    onClick={() => openPlanEditor(plan)}
                    className="inline-flex items-center gap-1 rounded-md border border-[#CBD3E1] px-2.5 py-1 text-[11px] font-medium text-[#0B162C] hover:bg-[#F4F6FA] cursor-pointer"
                  >
                    <Pencil className="w-3 h-3" aria-hidden="true" />
                    <span>{t('Modifier', 'Edit')}</span>
                  </button>
                ) : null}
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

      {/* Super Admin Plan Edit Form */}
      {isSuperAdmin && editingPlan ? (
        <form
          onSubmit={handleSavePlan}
          className="rounded-xl border border-[#1D56EB]/40 bg-[#F8FAFD] p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-semibold text-[#0B162C]">
              {t(`Modifier le forfait ${editingPlan.name}`, `Edit plan ${editingPlan.name}`)}
            </h3>
            <button
              type="button"
              onClick={() => setEditingPlan(null)}
              className="text-xs text-[#64748B] hover:text-[#0B162C] cursor-pointer"
            >
              {t('Fermer', 'Close')}
            </button>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-[#334155]">
                {t(`Prix (${editingPlan.currency})`, `Price (${editingPlan.currency})`)}
              </label>
              <input
                type="number"
                min={0}
                required
                value={planPrice}
                onChange={(e) => setPlanPrice(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#CBD3E1] bg-white px-3 py-2 text-sm text-[#0B162C]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#334155]">
                {t('Durée (jours)', 'Duration (days)')}
              </label>
              <input
                type="number"
                min={1}
                required
                value={planDays}
                onChange={(e) => setPlanDays(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#CBD3E1] bg-white px-3 py-2 text-sm text-[#0B162C]"
              />
            </div>
            <div className="flex items-end pb-2">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-[#0B162C] cursor-pointer">
                <input
                  type="checkbox"
                  checked={planActive}
                  onChange={(e) => setPlanActive(e.target.checked)}
                />
                <span>{t('Forfait actif', 'Plan active')}</span>
              </label>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#334155]">
              {t('Description', 'Description')}
            </label>
            <input
              type="text"
              value={planDesc}
              onChange={(e) => setPlanDesc(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#CBD3E1] bg-white px-3 py-2 text-sm text-[#0B162C]"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditingPlan(null)}
              className="rounded-lg border border-[#CBD3E1] bg-white px-3.5 py-2 text-xs font-medium text-[#475569] cursor-pointer"
            >
              {t('Annuler', 'Cancel')}
            </button>
            <button
              type="submit"
              disabled={planBusy}
              className="rounded-lg bg-[#1D56EB] px-4 py-2 text-xs font-medium text-white hover:bg-[#1746C4] disabled:opacity-50 cursor-pointer"
            >
              {planBusy ? t('Enregistrement…', 'Saving...') : t('Enregistrer le forfait', 'Save plan')}
            </button>
          </div>
        </form>
      ) : null}

      {/* Super Admin Manual Subscription Management Panel */}
      {isSuperAdmin && selectedSub ? (
        <form
          onSubmit={handleManageSub}
          className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-5 space-y-3"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-semibold text-[#92400E]">
              {t(
                `Action manuelle sur l’abonnement (${selectedSub.planName || selectedSub.planCode})`,
                `Manual action on subscription (${selectedSub.planName || selectedSub.planCode})`
              )}
            </h3>
            <button
              type="button"
              onClick={() => setSelectedSub(null)}
              className="text-xs text-[#92400E] hover:underline cursor-pointer"
            >
              {t('Fermer', 'Close')}
            </button>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-[#78350F]">
                {t('Action', 'Action')}
              </label>
              <select
                value={subAction}
                onChange={(e) => setSubAction(e.target.value as typeof subAction)}
                className="mt-1 w-full rounded-lg border border-[#F59E0B] bg-white px-3 py-2 text-xs text-[#0B162C]"
              >
                <option value="extend">{t('Prolonger', 'Extend')}</option>
                <option value="expire">{t('Marquer expiré', 'Mark expired')}</option>
                <option value="cancel">{t('Annuler', 'Cancel')}</option>
              </select>
            </div>
            {subAction === 'extend' ? (
              <div>
                <label className="block text-xs font-medium text-[#78350F]">
                  {t('Jours à ajouter', 'Days to add')}
                </label>
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={extendDays}
                  onChange={(e) => setExtendDays(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#F59E0B] bg-white px-3 py-2 text-xs text-[#0B162C]"
                />
              </div>
            ) : null}
            <div>
              <label className="block text-xs font-medium text-[#78350F]">
                {t('Motif (journalisé)', 'Reason (audited)')}
              </label>
              <input
                type="text"
                value={actionReason}
                onChange={(e) => setActionReason(e.target.value)}
                placeholder={t('Justification administrative...', 'Admin justification...')}
                className="mt-1 w-full rounded-lg border border-[#F59E0B] bg-white px-3 py-2 text-xs text-[#0B162C]"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="submit"
              disabled={subBusy}
              className="rounded-lg bg-[#92400E] px-4 py-2 text-xs font-medium text-white hover:bg-[#78350F] disabled:opacity-50 cursor-pointer"
            >
              {subBusy ? t('Traitement…', 'Processing...') : t('Confirmer et journaliser', 'Confirm & audit')}
            </button>
          </div>
        </form>
      ) : null}

      <div className="rounded-lg border border-[#E2E7F0] bg-[#F8FAFD] px-4 py-2.5 text-xs text-[#475569]">
        {isSuperAdmin
          ? t(
              'Aucun paiement n’est simulé depuis cette interface. Les modifications de forfaits et actions manuelles (prolongation, expiration, annulation) passent par le serveur et sont inscrites dans admin_activity_logs.',
              'No payment is simulated here. Plan edits and manual subscription actions go through the server and are audited in admin_activity_logs.'
            )
          : t(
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
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
              className="rounded-lg border border-[#CBD3E1] bg-white px-3 py-1.5 text-xs text-[#0B162C]"
            >
              <option value="ALL">{t('Tous les statuts', 'All statuses')}</option>
              <option value="active">{t('Actif', 'Active')}</option>
              <option value="pending_payment">{t('En attente', 'Pending payment')}</option>
              <option value="expired">{t('Expiré', 'Expired')}</option>
              <option value="cancelled">{t('Annulé', 'Cancelled')}</option>
            </select>
            <span className="text-xs text-[#64748B]">
              {t(`${filteredSubs.length} abonnement(s)`, `${filteredSubs.length} subscription(s)`)}
            </span>
          </div>

          {pagedSubs.length === 0 ? (
            <EmptyState
              icon={CreditCard}
              title={t('Aucun abonnement enregistré', 'No subscription records found')}
              description={t(
                'Les abonnements enregistrés dans Supabase s’afficheront ici.',
                'Subscription records stored in Supabase will be listed here.'
              )}
            />
          ) : (
            <div className="space-y-3">
              <div className="overflow-x-auto rounded-xl border border-[#E2E7F0] bg-white">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[#E2E7F0] bg-[#F8FAFD] text-xs font-medium text-[#475569]">
                    <tr>
                      <th className="px-5 py-3">{t('Candidat', 'Candidate')}</th>
                      <th className="px-5 py-3">{t('Offre', 'Plan')}</th>
                      <th className="px-5 py-3">{t('Statut', 'Status')}</th>
                      <th className="px-5 py-3">{t('Début', 'Started')}</th>
                      <th className="px-5 py-3">{t('Expiration', 'Expires')}</th>
                      {isSuperAdmin ? (
                        <th className="px-5 py-3 text-right">{t('Actions', 'Actions')}</th>
                      ) : null}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF2F7]">
                    {pagedSubs.map((sub) => {
                      const st = formatSubStatus(sub);
                      return (
                        <tr key={sub.id}>
                          <td className="px-5 py-3 text-xs text-[#475569]">
                            {emailByUserId.get(sub.userId) || `${sub.userId.slice(0, 8)}...`}
                          </td>
                          <td className="px-5 py-3 font-semibold text-[#0B162C]">
                            {sub.planName || sub.planCode}
                          </td>
                          <td className="px-5 py-3">
                            <StatusText tone={st.tone} label={st.label} />
                          </td>
                          <td className="px-5 py-3 font-mono text-xs text-[#475569]">
                            {sub.startedAt ? new Date(sub.startedAt).toLocaleDateString(locale) : '—'}
                          </td>
                          <td className="px-5 py-3 font-mono text-xs text-[#475569]">
                            {sub.expiresAt ? new Date(sub.expiresAt).toLocaleDateString(locale) : '—'}
                          </td>
                          {isSuperAdmin ? (
                            <td className="px-5 py-3 text-right">
                              <button
                                type="button"
                                onClick={() => {
                                  setNotice(null);
                                  setSelectedSub(sub);
                                  setSubAction('extend');
                                }}
                                className="rounded-md border border-[#CBD3E1] px-2.5 py-1 text-[11px] font-medium text-[#0B162C] hover:bg-[#F4F6FA] cursor-pointer"
                              >
                                {t('Gérer', 'Manage')}
                              </button>
                            </td>
                          ) : null}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {totalSubPages > 1 ? (
                <div className="flex items-center justify-between text-xs text-[#475569]">
                  <span>
                    {t(`Page ${subPage} / ${totalSubPages}`, `Page ${subPage} / ${totalSubPages}`)}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={subPage <= 1}
                      onClick={() => setSubPage((p) => Math.max(1, p - 1))}
                      className="inline-flex items-center gap-1 rounded-md border border-[#CBD3E1] bg-white px-2.5 py-1 disabled:opacity-40 cursor-pointer"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t('Précédent', 'Prev')}</span>
                    </button>
                    <button
                      type="button"
                      disabled={subPage >= totalSubPages}
                      onClick={() => setSubPage((p) => Math.min(totalSubPages, p + 1))}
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
      ) : pagedTx.length === 0 ? (
        <EmptyState
          icon={ReceiptText}
          title={t('Aucune transaction enregistrée', 'No payment transactions recorded')}
          description={t(
            'L’historique des transactions vérifiées côté serveur apparaîtra ici dès que le prestataire de paiement sera actif.',
            'Server-verified payment transaction history will appear here once a payment provider is active.'
          )}
        />
      ) : (
        <div className="space-y-3">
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
                {pagedTx.map((tx) => (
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
                        tone={
                          tx.status === 'confirmed' || tx.status === 'paid' || tx.status === 'succeeded'
                            ? 'success'
                            : 'warning'
                        }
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

          {totalTxPages > 1 ? (
            <div className="flex items-center justify-between text-xs text-[#475569]">
              <span>
                {t(`Page ${txPage} / ${totalTxPages}`, `Page ${txPage} / ${totalTxPages}`)}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={txPage <= 1}
                  onClick={() => setTxPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 rounded-md border border-[#CBD3E1] bg-white px-2.5 py-1 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t('Précédent', 'Prev')}</span>
                </button>
                <button
                  type="button"
                  disabled={txPage >= totalTxPages}
                  onClick={() => setTxPage((p) => Math.min(totalTxPages, p + 1))}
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
    </AppShell>
  );
}
