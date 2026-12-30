import { useCallback, useEffect, useState } from 'react';
import {
  Globe,
  ShieldCheck,
  Info,
  RefreshCw,
  Crown,
  RotateCcw,
  Plus,
  Trash2,
} from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { StatusText } from '../../components/shared/StatusText';
import { ErrorState } from '../../components/shared/ErrorState';
import {
  FOUNDER_PROTECTED_META,
  LANDING_FAQ_ITEMS,
  SUPABASE_PROJECT_META,
} from '../../config/constants';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { fetchServerConfigStatus } from '../../services/api/serverApi';
import { listSubscriptionPlans } from '../../services/supabase/database';
import type { ServerConfigStatus } from '../../types';

interface LivePlanSummary {
  id: string;
  name: string;
  slug: string;
  price: number;
  currency: string;
  durationDays: number;
  description: string | null;
  isActive: boolean;
}

interface FaqDraftItem {
  question: string;
  answer: string;
}

const DEFAULT_PUBLIC_DRAFT = {
  heroTitle: 'Préparez efficacement le TCF Canada en conditions réelles',
  heroSubtitle:
    'Entraînez-vous sur les quatre épreuves (Compréhension Orale, Compréhension Écrite, Expression Orale et Expression Écrite) avec suivi de progression.',
  bannerNotice: '',
  contactEmail: '',
  contactPhone: '',
  whatsappUrl: '',
  facebookUrl: '',
  seoTitle: 'TCF Canada Pro — Préparation complète CO, CE, EO et EE',
  seoDescription:
    'Plateforme de préparation au TCF Canada : simulations chronométrées, enregistrement oral, éditeur d’expression écrite et correspondance NCLC indicative.',
};

export function SuperAdminSettingsPage() {
  const { isConfigured, isSuperAdmin } = useAuth();
  const { lang, t } = useLanguage();
  const [tab, setTab] = useState<'site' | 'security'>('site');

  const [configStatus, setConfigStatus] = useState<ServerConfigStatus | null>(null);
  const [configError, setConfigError] = useState<string | null>(null);
  const [plans, setPlans] = useState<LivePlanSummary[]>([]);
  const [plansError, setPlansError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Local non-persisted CMS preview draft (honestly labeled)
  const [draft, setDraft] = useState(DEFAULT_PUBLIC_DRAFT);
  const [faqDraft, setFaqDraft] = useState<FaqDraftItem[]>(
    LANDING_FAQ_ITEMS.map((item) => ({ question: item.question, answer: item.answer }))
  );

  const locale = lang === 'fr' ? 'fr-FR' : 'en-CA';

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setConfigError(null);
    setPlansError(null);
    const [cfgRes, planRes] = await Promise.all([
      fetchServerConfigStatus(),
      isConfigured && isSuperAdmin
        ? listSubscriptionPlans()
        : Promise.resolve({ data: [], error: null }),
    ]);
    if (cfgRes.error) setConfigError(cfgRes.error);
    else setConfigStatus(cfgRes.data);

    if (planRes.error) setPlansError(planRes.error);
    else setPlans(planRes.data ?? []);
    setLoading(false);
  }, [isConfigured, isSuperAdmin]);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  function resetDraft() {
    setDraft(DEFAULT_PUBLIC_DRAFT);
    setFaqDraft(
      LANDING_FAQ_ITEMS.map((item) => ({ question: item.question, answer: item.answer }))
    );
  }

  function updateFaqItem(index: number, field: 'question' | 'answer', value: string) {
    setFaqDraft((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, [field]: value } : item))
    );
  }

  function addFaqItem() {
    setFaqDraft((prev) => [...prev, { question: '', answer: '' }]);
  }

  function removeFaqItem(index: number) {
    setFaqDraft((prev) => prev.filter((_, idx) => idx !== index));
  }

  return (
    <AppShell
      variant="admin"
      breadcrumb={t('Super administration / Paramètres', 'Super Admin / Settings')}
      sectionTitle={t('Site public et paramètres sécurité', 'Public Site & Security Settings')}
      action={
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg bg-[#F1F5F9] p-1">
            <button
              type="button"
              onClick={() => setTab('site')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                tab === 'site' ? 'bg-white text-[#0B162C] shadow-xs' : 'text-[#475569]'
              }`}
            >
              {t('Site public & aperçu', 'Public site & preview')}
            </button>
            <button
              type="button"
              onClick={() => setTab('security')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                tab === 'security' ? 'bg-white text-[#0B162C] shadow-xs' : 'text-[#475569]'
              }`}
            >
              {t('Sécurité & système', 'Security & system')}
            </button>
          </div>
          <button
            type="button"
            onClick={loadSettings}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD3E1] bg-white px-3 py-1.5 text-xs font-medium text-[#0B162C] hover:bg-[#F4F6FA] disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>{t('Actualiser', 'Refresh')}</span>
          </button>
        </div>
      }
    >
      {tab === 'site' ? (
        <div className="space-y-6">
          <div className="flex items-start gap-3 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 text-xs text-[#92400E]">
            <Info className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1">
              <p className="font-semibold">
                {t(
                  'Mode aperçu local uniquement — aucune table site_settings dans Supabase',
                  'Local preview mode only — no site_settings table in Supabase'
                )}
              </p>
              <p>
                {t(
                  'Conformément au schéma réel de tcf-canada-pro, aucune table de gestion de contenu éditorial (site_settings) n’existe encore. Les modifications saisies ici servent à prévisualiser les textes, FAQ, coordonnées et balises SEO sans simuler d’enregistrement en base. La proposition SQL optionnelle est fournie séparément dans le rapport final.',
                  'According to the live tcf-canada-pro schema, no CMS table (site_settings) exists yet. Edits here preview texts, FAQ, contact info, and SEO tags without simulating database persistence.'
                )}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Editable Preview Form */}
            <section className="lg:col-span-7 space-y-5 rounded-xl border border-[#E2E7F0] bg-white p-6">
              <div className="flex items-center justify-between gap-2 border-b border-[#EEF2F7] pb-3">
                <div className="flex items-center gap-2">
                  <Globe className="w-4 h-4 text-[#1D56EB]" aria-hidden="true" />
                  <h2 className="font-display text-base font-semibold text-[#0B162C]">
                    {t('Textes publics, contact et SEO', 'Public copy, contact & SEO')}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={resetDraft}
                  className="inline-flex items-center gap-1 rounded-md border border-[#CBD3E1] px-2.5 py-1 text-[11px] font-medium text-[#475569] hover:bg-[#F4F6FA] cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  <span>{t('Réinitialiser', 'Reset')}</span>
                </button>
              </div>

              <div className="space-y-3">
                <div>
                  <label htmlFor="cms-hero-title" className="block text-xs font-medium text-[#334155]">
                    {t('Titre principal (Hero)', 'Hero headline')}
                  </label>
                  <input
                    id="cms-hero-title"
                    type="text"
                    value={draft.heroTitle}
                    onChange={(e) => setDraft({ ...draft, heroTitle: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-[#CBD3E1] px-3 py-2 text-sm text-[#0B162C]"
                  />
                </div>
                <div>
                  <label htmlFor="cms-hero-sub" className="block text-xs font-medium text-[#334155]">
                    {t('Sous-titre d’accueil', 'Hero subtitle')}
                  </label>
                  <textarea
                    id="cms-hero-sub"
                    rows={3}
                    value={draft.heroSubtitle}
                    onChange={(e) => setDraft({ ...draft, heroSubtitle: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-[#CBD3E1] px-3 py-2 text-sm text-[#0B162C]"
                  />
                </div>
                <div>
                  <label htmlFor="cms-banner" className="block text-xs font-medium text-[#334155]">
                    {t('Bannière d’information publique (optionnel)', 'Public announcement banner (optional)')}
                  </label>
                  <input
                    id="cms-banner"
                    type="text"
                    value={draft.bannerNotice}
                    onChange={(e) => setDraft({ ...draft, bannerNotice: e.target.value })}
                    placeholder={t('Ex. Maintenance programmée dimanche à 22h...', 'E.g. Scheduled maintenance...')}
                    className="mt-1 w-full rounded-lg border border-[#CBD3E1] px-3 py-2 text-sm text-[#0B162C]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 border-t border-[#EEF2F7] pt-4">
                <div>
                  <label htmlFor="cms-email" className="block text-xs font-medium text-[#334155]">
                    {t('Courriel de contact public', 'Public contact email')}
                  </label>
                  <input
                    id="cms-email"
                    type="email"
                    value={draft.contactEmail}
                    onChange={(e) => setDraft({ ...draft, contactEmail: e.target.value })}
                    placeholder="contact@domaine.com"
                    className="mt-1 w-full rounded-lg border border-[#CBD3E1] px-3 py-2 text-sm text-[#0B162C]"
                  />
                </div>
                <div>
                  <label htmlFor="cms-phone" className="block text-xs font-medium text-[#334155]">
                    {t('Téléphone / support', 'Phone / support')}
                  </label>
                  <input
                    id="cms-phone"
                    type="text"
                    value={draft.contactPhone}
                    onChange={(e) => setDraft({ ...draft, contactPhone: e.target.value })}
                    placeholder="+237 ..."
                    className="mt-1 w-full rounded-lg border border-[#CBD3E1] px-3 py-2 text-sm text-[#0B162C]"
                  />
                </div>
                <div>
                  <label htmlFor="cms-wa" className="block text-xs font-medium text-[#334155]">
                    {t('Lien WhatsApp / communauté', 'WhatsApp / community link')}
                  </label>
                  <input
                    id="cms-wa"
                    type="url"
                    value={draft.whatsappUrl}
                    onChange={(e) => setDraft({ ...draft, whatsappUrl: e.target.value })}
                    placeholder="https://..."
                    className="mt-1 w-full rounded-lg border border-[#CBD3E1] px-3 py-2 text-sm text-[#0B162C]"
                  />
                </div>
                <div>
                  <label htmlFor="cms-fb" className="block text-xs font-medium text-[#334155]">
                    {t('Réseau social (Facebook / Instagram)', 'Social link (Facebook / Instagram)')}
                  </label>
                  <input
                    id="cms-fb"
                    type="url"
                    value={draft.facebookUrl}
                    onChange={(e) => setDraft({ ...draft, facebookUrl: e.target.value })}
                    placeholder="https://..."
                    className="mt-1 w-full rounded-lg border border-[#CBD3E1] px-3 py-2 text-sm text-[#0B162C]"
                  />
                </div>
              </div>

              <div className="space-y-3 border-t border-[#EEF2F7] pt-4">
                <h3 className="text-xs font-semibold text-[#0B162C]">
                  {t('Métadonnées SEO', 'SEO metadata')}
                </h3>
                <div>
                  <label htmlFor="cms-seo-title" className="block text-xs font-medium text-[#334155]">
                    {t('Balise <title>', '<title> tag')}
                  </label>
                  <input
                    id="cms-seo-title"
                    type="text"
                    value={draft.seoTitle}
                    onChange={(e) => setDraft({ ...draft, seoTitle: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-[#CBD3E1] px-3 py-2 text-sm text-[#0B162C]"
                  />
                </div>
                <div>
                  <label htmlFor="cms-seo-desc" className="block text-xs font-medium text-[#334155]">
                    {t('Méta-description', 'Meta description')}
                  </label>
                  <textarea
                    id="cms-seo-desc"
                    rows={2}
                    value={draft.seoDescription}
                    onChange={(e) => setDraft({ ...draft, seoDescription: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-[#CBD3E1] px-3 py-2 text-sm text-[#0B162C]"
                  />
                </div>
              </div>

              <div className="space-y-3 border-t border-[#EEF2F7] pt-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-[#0B162C]">
                    {t('Questions fréquentes (FAQ)', 'Frequently asked questions (FAQ)')}
                  </h3>
                  <button
                    type="button"
                    onClick={addFaqItem}
                    className="inline-flex items-center gap-1 rounded-md border border-[#CBD3E1] px-2.5 py-1 text-[11px] font-medium text-[#0B162C] hover:bg-[#F4F6FA] cursor-pointer"
                  >
                    <Plus className="w-3 h-3" aria-hidden="true" />
                    <span>{t('Ajouter', 'Add')}</span>
                  </button>
                </div>
                <div className="space-y-3">
                  {faqDraft.map((item, idx) => (
                    <div key={idx} className="rounded-lg border border-[#E2E7F0] bg-[#F8FAFD] p-3 space-y-2">
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={item.question}
                          onChange={(e) => updateFaqItem(idx, 'question', e.target.value)}
                          placeholder={t('Question...', 'Question...')}
                          className="flex-1 rounded-md border border-[#CBD3E1] bg-white px-2.5 py-1.5 text-xs text-[#0B162C]"
                        />
                        <button
                          type="button"
                          onClick={() => removeFaqItem(idx)}
                          aria-label={t('Retirer cette question', 'Remove FAQ item')}
                          className="rounded-md p-1.5 text-[#991B1B] hover:bg-[#FEF2F2] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                      <textarea
                        rows={2}
                        value={item.answer}
                        onChange={(e) => updateFaqItem(idx, 'answer', e.target.value)}
                        placeholder={t('Réponse...', 'Answer...')}
                        className="w-full rounded-md border border-[#CBD3E1] bg-white px-2.5 py-1.5 text-xs text-[#0B162C]"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* Live Preview + Real Plans */}
            <aside className="lg:col-span-5 space-y-5">
              <div className="rounded-xl border border-[#1A3056] bg-[#0B162C] p-5 text-white space-y-3">
                <div className="text-[11px] font-medium text-amber-300">
                  {t('Aperçu immédiat (non publié)', 'Live preview (unpublished)')}
                </div>
                {draft.bannerNotice.trim() ? (
                  <div className="rounded-md bg-[#1D56EB]/30 px-3 py-1.5 text-[11px] text-blue-100">
                    {draft.bannerNotice}
                  </div>
                ) : null}
                <h3 className="font-display text-lg font-semibold leading-snug">
                  {draft.heroTitle || '—'}
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {draft.heroSubtitle || '—'}
                </p>
                <div className="border-t border-[#1A3056] pt-3 text-[11px] text-slate-400 space-y-1">
                  <div>
                    <span className="text-slate-300">SEO :</span> {draft.seoTitle}
                  </div>
                  <div className="truncate">{draft.seoDescription}</div>
                </div>
              </div>

              <div className="rounded-xl border border-[#E2E7F0] bg-white p-5 space-y-3">
                <h3 className="font-display text-sm font-semibold text-[#0B162C]">
                  {t('Offres affichées (source réelle Supabase)', 'Displayed plans (live Supabase source)')}
                </h3>
                {plansError ? (
                  <ErrorState
                    title={t('Erreur de chargement des forfaits', 'Plan loading error')}
                    message={plansError}
                    onRetry={loadSettings}
                    retrying={loading}
                  />
                ) : plans.length === 0 ? (
                  <p className="text-xs text-[#64748B]">
                    {t('Aucun forfait trouvé dans subscription_plans.', 'No plans found in subscription_plans.')}
                  </p>
                ) : (
                  <ul className="divide-y divide-[#EEF2F7] text-xs">
                    {plans.map((p) => (
                      <li key={p.id} className="flex items-center justify-between py-2">
                        <div>
                          <div className="font-semibold text-[#0B162C]">{p.name}</div>
                          <div className="text-[#64748B]">
                            {p.durationDays} {t('jours', 'days')}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="font-mono font-semibold text-[#0B162C]">
                            {p.price.toLocaleString(locale)} {p.currency}
                          </div>
                          <StatusText
                            tone={p.isActive ? 'success' : 'neutral'}
                            label={p.isActive ? t('Actif', 'Active') : t('Inactif', 'Inactive')}
                          />
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </aside>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {configError ? (
            <ErrorState
              title={t('Impossible de vérifier le statut serveur', 'Unable to verify server status')}
              message={configError}
              onRetry={loadSettings}
              retrying={loading}
            />
          ) : null}

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Project Parameters (Read-only, zero secrets) */}
            <section className="rounded-xl border border-[#E2E7F0] bg-white p-6 space-y-4">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#1D56EB]" aria-hidden="true" />
                <h2 className="font-display text-base font-semibold text-[#0B162C]">
                  {t('Configuration plateforme (lecture seule)', 'Platform configuration (read-only)')}
                </h2>
              </div>
              <dl className="divide-y divide-[#EEF2F7] text-xs">
                <div className="flex items-center justify-between py-2.5">
                  <dt className="text-[#64748B]">{t('Projet Supabase', 'Supabase project')}</dt>
                  <dd className="font-mono text-[#0B162C]">{SUPABASE_PROJECT_META.projectName}</dd>
                </div>
                <div className="flex items-center justify-between py-2.5">
                  <dt className="text-[#64748B]">{t('Référence projet', 'Project ref')}</dt>
                  <dd className="font-mono text-[#0B162C]">
                    {configStatus?.supabaseProjectRef || SUPABASE_PROJECT_META.projectRef}
                  </dd>
                </div>
                <div className="flex items-center justify-between py-2.5">
                  <dt className="text-[#64748B]">{t('Région', 'Region')}</dt>
                  <dd className="font-mono text-[#0B162C]">
                    {configStatus?.supabaseRegion || SUPABASE_PROJECT_META.region}
                  </dd>
                </div>
                <div className="flex items-center justify-between py-2.5">
                  <dt className="text-[#64748B]">
                    {t('Limite d’appareils actifs par compte', 'Max active devices per account')}
                  </dt>
                  <dd className="font-mono text-[#0B162C]">{SUPABASE_PROJECT_META.maxActiveDevices}</dd>
                </div>
              </dl>
            </section>

            {/* Readiness Booleans (no secret values exposed) */}
            <section className="rounded-xl border border-[#E2E7F0] bg-white p-6 space-y-4">
              <h2 className="font-display text-base font-semibold text-[#0B162C]">
                {t('État des intégrations serveur', 'Server integration readiness')}
              </h2>
              <p className="text-xs text-[#64748B]">
                {t(
                  'Seuls des indicateurs booléens sont exposés. Aucune clé privée ni variable secrète n’est affichée dans le navigateur.',
                  'Only readiness booleans are exposed. No private keys or secrets are ever sent to the browser.'
                )}
              </p>
              <dl className="divide-y divide-[#EEF2F7] text-xs">
                <div className="flex items-center justify-between py-2.5">
                  <dt className="text-[#334155]">
                    {t('Client Supabase (URL + clé publique)', 'Supabase client (URL + public key)')}
                  </dt>
                  <dd>
                    <StatusText
                      tone={configStatus?.clientConfigured ? 'success' : 'warning'}
                      label={
                        configStatus?.clientConfigured
                          ? t('Configuré', 'Configured')
                          : t('Absent', 'Missing')
                      }
                    />
                  </dd>
                </div>
                <div className="flex items-center justify-between py-2.5">
                  <dt className="text-[#334155]">
                    {t('API privilégiée serveur (SUPABASE_SERVICE_ROLE_KEY)', 'Server privileged API (SUPABASE_SERVICE_ROLE_KEY)')}
                  </dt>
                  <dd>
                    <StatusText
                      tone={configStatus?.serverAdminConfigured ? 'success' : 'warning'}
                      label={
                        configStatus?.serverAdminConfigured
                          ? t('Prêt', 'Ready')
                          : t('Non configuré', 'Not configured')
                      }
                    />
                  </dd>
                </div>
                <div className="flex items-center justify-between py-2.5">
                  <dt className="text-[#334155]">
                    {t('Prestataire de paiement réel', 'Real payment provider')}
                  </dt>
                  <dd>
                    <StatusText
                      tone={configStatus?.paymentProviderConfigured ? 'success' : 'neutral'}
                      label={
                        configStatus?.paymentProviderConfigured
                          ? t('Connecté', 'Connected')
                          : t('Inactif (en attente)', 'Inactive (pending)')
                      }
                    />
                  </dd>
                </div>
              </dl>
            </section>
          </div>

          {/* Protected Founder Identity */}
          <section className="rounded-xl border border-[#1A3056] bg-[#0B162C] p-6 text-white space-y-3">
            <div className="flex items-center gap-2">
              <Crown className="w-4 h-4 text-amber-300" aria-hidden="true" />
              <h2 className="font-display text-base font-semibold">
                {t('Protection immuable du compte Fondateur', 'Immutable Founder Account Protection')}
              </h2>
            </div>
            <p className="text-xs text-slate-300">
              {t(
                'Ce compte ne peut être ni suspendu, ni rétrogradé, ni supprimé par un administrateur ou un autre super administrateur depuis les routes serveur de l’application.',
                'This account cannot be suspended, demoted, or deleted by any admin or other super admin through the application server routes.'
              )}
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 pt-1 text-xs">
              <div className="rounded-lg border border-[#1A3056] bg-[#112240] px-3 py-2">
                <div className="text-slate-400">{t('Courriel protégé', 'Protected email')}</div>
                <div className="mt-0.5 font-mono text-white">{FOUNDER_PROTECTED_META.email}</div>
              </div>
              <div className="rounded-lg border border-[#1A3056] bg-[#112240] px-3 py-2">
                <div className="text-slate-400">{t('Identifiant UUID protégé', 'Protected UUID')}</div>
                <div className="mt-0.5 font-mono text-white break-all">{FOUNDER_PROTECTED_META.userId}</div>
              </div>
            </div>
          </section>
        </div>
      )}
    </AppShell>
  );
}
