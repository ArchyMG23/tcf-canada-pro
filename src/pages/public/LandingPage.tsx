import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ChevronDown,
  Check,
  TrendingUp,
  Mic,
  BookOpen,
  Users,
  ShieldCheck,
  Clock,
  Video,
  Headphones,
  Mail,
} from 'lucide-react';
import { PublicHeader } from '../../components/layout/PublicHeader';
import { PublicFooter } from '../../components/layout/PublicFooter';
import { SafeImage } from '../../components/shared/SafeImage';
import { NclcCalculatorSection } from './NclcCalculatorSection';
import {
  APP_IMAGES,
  LANDING_FAQ_ITEMS,
  SUBSCRIPTION_PLANS,
  TCF_MODULES,
} from '../../config/constants';
import { useLanguage } from '../../context/LanguageContext';

export function LandingPage() {
  const { lang, t } = useLanguage();
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const [showAllFaq, setShowAllFaq] = useState(false);

  const visibleFaqs = showAllFaq ? LANDING_FAQ_ITEMS : LANDING_FAQ_ITEMS.slice(0, 4);

  const advantages = [
    {
      title: t('Suivi de Progression', 'Progress Tracking'),
      description: t(
        'Suivez vos résultats et sessions dans votre tableau de bord pour identifier vos axes d’amélioration.',
        'Track your results and sessions in your dashboard to identify areas to improve.'
      ),
      icon: TrendingUp,
    },
    {
      title: t('Simulateur Oral', 'Oral Simulator'),
      description: t(
        'Entraînez-vous à l’expression orale avec minuterie de préparation, enregistrement micro et réécoute.',
        'Practice speaking with a preparation timer, microphone recording, and playback review.'
      ),
      icon: Mic,
    },
    {
      title: t('Contenus Structurés', 'Structured Content'),
      description: t(
        'Séries, exercices, documents et corrections importés et organisés par l’administration.',
        'Series, exercises, documents, and corrections curated and organized by administrators.'
      ),
      icon: BookOpen,
    },
    {
      title: t('Accompagnement', 'Guided Support'),
      description: t(
        'Un espace clair conçu pour préparer méthodiquement chaque épreuve du TCF Canada.',
        'A clear workspace designed to methodically prepare each TCF Canada module.'
      ),
      icon: Users,
    },
    {
      title: t('Conditions Réelles', 'Exam Conditions'),
      description: t(
        'Exercez-vous avec chronomètre, navigation par question et éditeur d’expression écrite dédié.',
        'Practice with timers, question navigation, and a dedicated written expression editor.'
      ),
      icon: ShieldCheck,
    },
    {
      title: t('Accès 24/7', '24/7 Access'),
      description: t(
        'Préparez-vous à votre rythme sur ordinateur ou mobile (jusqu’à 2 appareils actifs par compte).',
        'Prepare at your own pace on desktop or mobile (up to 2 active devices per account).'
      ),
      icon: Clock,
    },
  ];

  const journeySteps = [
    { number: '1', label: t('Apprenez les méthodes', 'Learn the methods') },
    { number: '2', label: t('Entraînez-vous avec le simulateur', 'Practice with the simulator') },
    { number: '3', label: t('Validez vos acquis', 'Validate your progress') },
    { number: '4', label: t('Soyez prêt pour le jour J', 'Be ready for exam day') },
  ];

  return (
    <div className="min-h-screen bg-white text-[#0B162C]">
      <PublicHeader />

      <main>
        {/* 1. Hero Banner (exact split teal-navy gradient matching video) */}
        <section className="relative overflow-hidden bg-gradient-to-r from-[#0E4A7B] via-[#123F6D] to-[#0B2447] text-white">
          <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 items-center">
              {/* Left Hero Copy + Two Stacked White Cards */}
              <div className="lg:col-span-6 relative z-10">
                <h1 className="font-display text-3xl font-bold tracking-tight text-white sm:text-5xl leading-[1.12]">
                  {t('Se préparer au TCF Canada', 'Prepare for TCF Canada')}
                </h1>
                <p className="mt-4 text-sm sm:text-base text-slate-200 leading-relaxed max-w-md">
                  {t(
                    'Plate-forme spécialisée dans la préparation au TCF Canada. Tests en conditions réelles.',
                    'A specialized platform dedicated to TCF Canada preparation in real exam conditions.'
                  )}
                </p>

                <div className="mt-7 space-y-3 max-w-sm">
                  <Link
                    to="/modules/ee"
                    className="group flex items-center justify-between rounded-xl bg-white px-4 py-3 text-[#0B162C] shadow-sm hover:bg-[#F8FAFD] transition-colors"
                  >
                    <div>
                      <div className="text-[10px] font-semibold uppercase tracking-wide text-[#1D56EB]">
                        {t('Accès direct', 'Direct access')}
                      </div>
                      <div className="text-sm font-semibold">
                        {t('Sujets d’Expression Écrite', 'Written Expression Prompts')}
                      </div>
                    </div>
                    <ArrowRight
                      className="w-4 h-4 text-[#1D56EB] group-hover:translate-x-0.5 transition-transform shrink-0"
                      aria-hidden="true"
                    />
                  </Link>

                  <Link
                    to="/modules/eo"
                    className="group flex items-center justify-between rounded-xl bg-white px-4 py-3 text-[#0B162C] shadow-sm hover:bg-[#F8FAFD] transition-colors"
                  >
                    <div>
                      <div className="text-[10px] font-semibold uppercase tracking-wide text-[#059669]">
                        {t('Accès direct', 'Direct access')}
                      </div>
                      <div className="text-sm font-semibold">
                        {t('Sujets d’Expression Orale', 'Oral Expression Prompts')}
                      </div>
                    </div>
                    <ArrowRight
                      className="w-4 h-4 text-[#059669] group-hover:translate-x-0.5 transition-transform shrink-0"
                      aria-hidden="true"
                    />
                  </Link>
                </div>
              </div>

              {/* Right Blended Editorial Visual */}
              <div className="lg:col-span-6">
                <div className="relative overflow-hidden rounded-2xl border border-white/15 shadow-lg aspect-[16/10]">
                  <SafeImage
                    src={APP_IMAGES.heroStudy}
                    alt="Candidat en préparation au TCF Canada"
                    fallbackLabel="Préparation TCF Canada"
                    className="h-full w-full object-cover"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0E4A7B]/45 via-transparent to-transparent"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 2. NOS NOUVEAUTÉS (Side-by-side white cards matching video) */}
        <section id="nouveautes" className="bg-white py-16 lg:py-20">
          <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
            <div className="text-center">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#1D56EB]">
                {t('Préparation Orale', 'Oral Preparation')}
              </p>
              <h2 className="mt-1.5 font-display text-3xl font-bold tracking-tight text-[#0B162C]">
                {lang === 'fr' ? (
                  <>
                    NOS <span className="text-[#1D56EB]">NOUVEAUTÉS</span>
                  </>
                ) : (
                  <>
                    WHAT’S <span className="text-[#1D56EB]">NEW</span>
                  </>
                )}
              </h2>
              <p className="mt-2 text-sm text-[#475569]">
                {t(
                  'Travaillez l’expression orale à l’écrit et à la voix, dans un espace dédié.',
                  'Practice oral expression in writing and by voice inside a dedicated workspace.'
                )}
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 items-stretch">
              {/* Left Card: Live oral exam */}
              <div className="flex flex-col justify-between overflow-hidden rounded-2xl border border-[#CBD3E1] bg-white shadow-xs">
                <div className="h-1.5 bg-[#1D56EB]" />
                <div className="p-6 flex-1 flex flex-col justify-between space-y-5">
                  <div>
                    <div className="flex items-center gap-2 text-xs font-medium text-[#1D56EB]">
                      <Video className="w-4 h-4" aria-hidden="true" />
                      <span>Accompagnement oral</span>
                    </div>
                    <h3 className="mt-3 font-display text-xl font-bold text-[#0B162C]">
                      Examen blanc oral en conditions réelles
                    </h3>
                    <p className="mt-2 text-sm text-[#475569] leading-relaxed">
                      Préparez les trois tâches d’expression orale avec chronomètre officiel et
                      retour structuré après chaque session enregistrée.
                    </p>

                    <div className="mt-5 rounded-xl border border-dashed border-[#CBD3E1] bg-[#F8FAFD] p-4">
                      <div className="text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">
                        Examinateurs
                      </div>
                      <p className="mt-1 text-xs text-[#475569]">
                        {t(
                          'La liste des examinateurs habilités et des créneaux disponibles est publiée depuis la console d’administration.',
                          'Authorized examiners and available slots are published from the administration console.'
                        )}
                      </p>
                    </div>

                    <ul className="mt-5 space-y-2 text-xs text-[#334155]">
                      <li className="flex items-center gap-2">
                        <Check className="w-3.5 h-3.5 text-[#059669] shrink-0" aria-hidden="true" />
                        <span>Structure complète : Tâches 1, 2 et 3</span>
                      </li>
                      <li className="flex items-center gap-2">
                        <Check className="w-3.5 h-3.5 text-[#059669] shrink-0" aria-hidden="true" />
                        <span>Historique des sessions et comptes rendus</span>
                      </li>
                      <li className="flex items-center gap-2">
                        <Check className="w-3.5 h-3.5 text-[#059669] shrink-0" aria-hidden="true" />
                        <span>Évaluation distincte des résultats officiels FEI</span>
                      </li>
                    </ul>
                  </div>

                  <div className="flex items-center justify-between border-t border-[#EEF2F7] pt-4">
                    <span className="text-xs font-medium text-[#64748B]">
                      Sur configuration
                    </span>
                    <Link
                      to="/app"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D56EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1746C4] transition-colors whitespace-nowrap"
                    >
                      <span>Accéder à l’espace</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </div>

              {/* Right Card: Oral simulator */}
              <div className="flex flex-col justify-between overflow-hidden rounded-2xl border border-[#CBD3E1] bg-white shadow-xs">
                <div className="h-1.5 bg-[#F59E0B]" />
                <div className="p-6 flex-1 flex flex-col justify-between space-y-5">
                  <div>
                    <div className="flex items-center gap-2 text-xs font-medium text-[#B45309]">
                      <Headphones className="w-4 h-4" aria-hidden="true" />
                      <span>Simulateur interactif</span>
                    </div>
                    <h3 className="mt-3 font-display text-xl font-bold text-[#0B162C]">
                      Simulateur d’expression orale intégré
                    </h3>
                    <p className="mt-2 text-sm text-[#475569] leading-relaxed">
                      {t(
                        'Enregistrez directement vos réponses depuis votre microphone, réécoutez votre prise et sauvegardez vos productions dans votre espace privé sécurisé.',
                        'Record your answers directly from your microphone, review playback, and save your recordings in your private secure space.'
                      )}
                    </p>

                    <div className="mt-5 overflow-hidden rounded-xl border border-[#E2E7F0] aspect-[16/7]">
                      <SafeImage
                        src={APP_IMAGES.oralStudio}
                        alt="Studio d’enregistrement pour la préparation orale"
                        fallbackLabel="Simulateur oral"
                        className="h-full w-full object-cover"
                      />
                    </div>

                    <ul className="mt-5 space-y-2 text-xs text-[#334155]">
                      <li className="flex items-center gap-2">
                        <Check className="w-3.5 h-3.5 text-[#059669] shrink-0" aria-hidden="true" />
                        <span>Minuteurs de préparation et de réponse séparés</span>
                      </li>
                      <li className="flex items-center gap-2">
                        <Check className="w-3.5 h-3.5 text-[#059669] shrink-0" aria-hidden="true" />
                        <span>Enregistrement micro navigateur et réécoute</span>
                      </li>
                      <li className="flex items-center gap-2">
                        <Check className="w-3.5 h-3.5 text-[#059669] shrink-0" aria-hidden="true" />
                        <span>Sauvegarde privée et sécurisée de vos productions</span>
                      </li>
                    </ul>
                  </div>

                  <div className="flex items-center justify-between border-t border-[#EEF2F7] pt-4">
                    <span className="text-xs font-medium text-[#64748B]">
                      Inclus dans les offres
                    </span>
                    <Link
                      to="/modules/eo"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#D97706] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B45309] transition-colors whitespace-nowrap"
                    >
                      <span>Ouvrir le simulateur</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </div>
            </div>

            {/* Horizontal 4-step journey bar (exact match to video) */}
            <div className="mt-8 rounded-2xl border border-[#E2E7F0] bg-[#F8FAFD] px-6 py-5">
              <div className="text-center text-xs font-semibold text-[#0B162C]">
                {t('Votre parcours vers la réussite à l’oral', 'Your path to oral exam success')}
              </div>
              <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
                {journeySteps.map((step) => (
                  <div key={step.number} className="text-center">
                    <div className="mx-auto flex h-7 w-7 items-center justify-center rounded-full bg-[#1D56EB] font-mono text-xs font-bold text-white">
                      {step.number}
                    </div>
                    <div className="mt-2 text-xs font-medium text-[#334155] leading-snug">
                      {step.label}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* 3. Les 4 Épreuves du TCF Canada (4 vivid blue-top cards matching video) */}
        <section id="epreuves" className="border-t border-[#EEF2F7] bg-white py-16 lg:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="text-center">
              <h2 className="font-display text-3xl font-bold tracking-tight text-[#0B162C]">
                {t('Les 4 Épreuves du TCF Canada', 'The 4 TCF Canada Modules')}
              </h2>
              <p className="mt-2 text-sm text-[#475569]">
                {t(
                  'Maîtrisez chaque épreuve avec nos espaces d’entraînement et simulations chronométrées.',
                  'Master each module with our dedicated practice workspaces and timed simulators.'
                )}
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {TCF_MODULES.map((mod) => (
                <Link
                  key={mod.code}
                  to={mod.route}
                  className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-[#E2E7F0] bg-white shadow-xs hover:border-[#1D56EB] transition-colors"
                >
                  <div className="bg-[#1D56EB] px-4 py-6 text-center text-white">
                    <h3 className="font-display text-base font-bold leading-snug">
                      {lang === 'fr' ? mod.frenchName : mod.englishName}
                    </h3>
                  </div>

                  <div className="flex flex-1 flex-col justify-between p-5 text-center">
                    <div>
                      <p className="text-xs text-[#475569] leading-relaxed">{mod.summary}</p>
                      <div className="mt-4 font-mono text-[11px] font-medium text-[#64748B]">
                        {mod.formatMeta}
                      </div>
                    </div>

                    <div className="mt-5 inline-flex items-center justify-center gap-1 text-xs font-semibold text-[#1D56EB] group-hover:gap-2 transition-all">
                      <span>{t('Commencer', 'Start')}</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* 4. Nos Avantages (3x2 grid matching video) */}
        <section id="advantages" className="border-t border-[#EEF2F7] bg-[#F8FAFD] py-16 lg:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="text-center">
              <h2 className="font-display text-3xl font-bold tracking-tight text-[#0B162C]">
                {t('Nos Avantages', 'Our Advantages')}
              </h2>
              <p className="mt-2 text-sm text-[#475569]">
                {t(
                  'Tout ce dont vous avez besoin pour structurer votre préparation au TCF Canada.',
                  'Everything you need to structure your TCF Canada preparation.'
                )}
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {advantages.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="rounded-xl border border-[#E2E7F0] bg-white p-5 shadow-xs"
                  >
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#1D56EB]">
                      <Icon className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <h3 className="mt-3 font-display text-sm font-bold text-[#0B162C]">
                      {item.title}
                    </h3>
                    <p className="mt-1.5 text-xs text-[#475569] leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* 5. Direction Pédagogique / Fondateur (Full vivid royal blue band with centered white card, matching video) */}
        <section className="bg-gradient-to-b from-[#1D56EB] to-[#1A43B5] py-16 lg:py-20 text-white">
          <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
            <div className="text-center">
              <h2 className="font-display text-3xl font-bold tracking-tight text-white">
                {t('Direction Pédagogique', 'Academic Direction')}
              </h2>
              <p className="mt-2 text-sm text-blue-100">
                {t(
                  'Présentation du formateur principal et de l’équipe éditoriale TCF Canada Pro',
                  'Lead instructor profile and TCF Canada Pro editorial team'
                )}
              </p>
            </div>

            <div className="mt-9 rounded-2xl bg-white p-6 sm:p-8 text-[#0B162C] shadow-lg">
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-12 items-center">
                <div className="sm:col-span-4">
                  <div className="overflow-hidden rounded-xl border border-[#E2E7F0] aspect-[4/3] sm:aspect-square">
                    <SafeImage
                      src={APP_IMAGES.pedagogyRoom}
                      alt={t('Salle pédagogique TCF Canada Pro', 'TCF Canada Pro teaching room')}
                      fallbackLabel="TCF Canada Pro"
                      className="h-full w-full object-cover"
                    />
                  </div>
                </div>
                <div className="sm:col-span-8 space-y-3">
                  <div>
                    <h3 className="font-display text-xl font-bold text-[#0B162C]">
                      {t('Profil formateur à publier', 'Instructor profile to be published')}
                    </h3>
                    <p className="text-xs font-medium text-[#1D56EB]">
                      {t(
                        'Géré depuis la console d’administration',
                        'Managed from the administration console'
                      )}
                    </p>
                  </div>
                  <p className="text-sm text-[#475569] leading-relaxed">
                    {t(
                      'Aucune biographie, photo ou certification fictive n’est intégrée en dur dans cette interface. Les informations vérifiées du formateur principal et ses domaines d’expertise sont renseignés directement depuis l’espace administrateur.',
                      'No fictional biography, photo, or certification is hardcoded in this interface. Verified lead instructor details and areas of expertise are published directly from the administration console.'
                    )}
                  </p>
                  <div className="pt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-medium text-[#334155]">
                    <span>{t('Expression Écrite', 'Written Expression')}</span>
                    <span aria-hidden="true">·</span>
                    <span>{t('Expression Orale', 'Oral Expression')}</span>
                    <span aria-hidden="true">·</span>
                    <span>{t('Méthodologie', 'Methodology')}</span>
                  </div>
                  <div className="pt-3 border-t border-[#EEF2F7] grid grid-cols-3 gap-4 text-center sm:text-left">
                    <div>
                      <div className="font-mono tabular-nums text-lg font-bold text-[#0B162C]">
                        4
                      </div>
                      <div className="text-[11px] text-[#64748B]">
                        {t('Épreuves TCF', 'TCF Modules')}
                      </div>
                    </div>
                    <div>
                      <div className="font-mono tabular-nums text-lg font-bold text-[#0B162C]">
                        3
                      </div>
                      <div className="text-[11px] text-[#64748B]">
                        {t('Offres d’accès', 'Access Plans')}
                      </div>
                    </div>
                    <div>
                      <div className="font-mono tabular-nums text-lg font-bold text-[#0B162C]">
                        2 max
                      </div>
                      <div className="text-[11px] text-[#64748B]">
                        {t('Appareils actifs', 'Active Devices')}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 6. Nos Offres (3-column pricing grid matching video styling with EXACT FCFA prices) */}
        <section id="offres" className="bg-white py-16 lg:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="text-center">
              <h2 className="font-display text-3xl font-bold tracking-tight text-[#0B162C]">
                {t('Nos Offres', 'Our Plans')}
              </h2>
              <p className="mt-2 text-sm text-[#475569]">
                {t(
                  'Choisissez la formule adaptée à votre durée de préparation',
                  'Choose the plan tailored to your preparation timeline'
                )}
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3 items-stretch">
              {SUBSCRIPTION_PLANS.map((plan) => {
                const style =
                  plan.code === 'BRONZE'
                    ? {
                        topBar: 'bg-[#1D56EB]',
                        border: 'border-[#CBD3E1]',
                        btn: 'bg-[#1D56EB] hover:bg-[#1746C4] text-white',
                        tag: 'ACCÈS 5 JOURS',
                      }
                    : plan.code === 'SILVER'
                      ? {
                          topBar: 'bg-[#0F172A]',
                          border: 'border-2 border-[#1D56EB]',
                          btn: 'bg-[#0F172A] hover:bg-[#1E293B] text-white',
                          tag: 'POPULAIRE',
                        }
                      : {
                          topBar: 'bg-[#D97706]',
                          border: 'border-[#FCD34D]',
                          btn: 'bg-[#D97706] hover:bg-[#B45309] text-white',
                          tag: '2 MOIS',
                        };

                return (
                  <div
                    key={plan.code}
                    className={`flex flex-col justify-between overflow-hidden rounded-2xl border bg-white shadow-xs ${style.border}`}
                  >
                    <div>
                      <div className={`${style.topBar} px-5 py-4 text-center text-white`}>
                        <div className="text-[10px] font-semibold uppercase tracking-wider opacity-85">
                          {style.tag}
                        </div>
                        <h3 className="mt-0.5 font-display text-lg font-bold">{plan.name}</h3>
                      </div>

                      <div className="p-6 text-center">
                        <div className="font-mono tabular-nums text-3xl font-bold text-[#0B162C]">
                          {plan.priceFormatted}
                        </div>
                        <div className="mt-1 text-xs font-medium text-[#64748B]">
                          Accès : {plan.durationLabel}
                        </div>

                        <p className="mt-4 text-xs text-[#475569] leading-relaxed">
                          {plan.description}
                        </p>

                        <ul className="mt-6 space-y-2.5 text-left text-xs text-[#334155] border-t border-[#EEF2F7] pt-5">
                          <li className="flex items-start gap-2">
                            <Check className="w-3.5 h-3.5 text-[#059669] shrink-0 mt-0.5" aria-hidden="true" />
                            <span>Compréhension Orale (CO) — séries publiées</span>
                          </li>
                          <li className="flex items-start gap-2">
                            <Check className="w-3.5 h-3.5 text-[#059669] shrink-0 mt-0.5" aria-hidden="true" />
                            <span>Compréhension Écrite (CE) — séries publiées</span>
                          </li>
                          <li className="flex items-start gap-2">
                            <Check className="w-3.5 h-3.5 text-[#059669] shrink-0 mt-0.5" aria-hidden="true" />
                            <span>Expression Orale (EO) — simulateur & enregistrements</span>
                          </li>
                          <li className="flex items-start gap-2">
                            <Check className="w-3.5 h-3.5 text-[#059669] shrink-0 mt-0.5" aria-hidden="true" />
                            <span>Expression Écrite (EE) — éditeur 3 tâches</span>
                          </li>
                          <li className="flex items-start gap-2">
                            <Check className="w-3.5 h-3.5 text-[#059669] shrink-0 mt-0.5" aria-hidden="true" />
                            <span>Maximum 2 appareils actifs par compte</span>
                          </li>
                        </ul>
                      </div>
                    </div>

                    <div className="px-6 pb-6 pt-2 text-center space-y-2">
                      <Link
                        to="/app/subscriptions"
                        className={`inline-flex w-full items-center justify-center rounded-lg px-4 py-2.5 text-xs font-bold uppercase tracking-wide transition-colors ${style.btn}`}
                      >
                        Voir l’offre {plan.name}
                      </Link>
                      <div className="text-[11px] text-[#64748B]">
                        Activation en ligne bientôt disponible
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-8 text-center">
              <Link
                to="/app/subscriptions"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D56EB] hover:underline"
              >
                <span>Consulter le statut de mon abonnement</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>

        {/* 7. Calculer votre niveau NCLC + Official IRCC Table */}
        <NclcCalculatorSection />

        {/* 8. Questions Fréquentes (Accordion matching video) */}
        <section id="faq" className="border-t border-[#E2E7F0] bg-white py-16 lg:py-20">
          <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
            <div className="text-center">
              <h2 className="font-display text-3xl font-bold tracking-tight text-[#0B162C]">
                {t('Questions Fréquentes', 'Frequently Asked Questions')}
              </h2>
              <p className="mt-2 text-sm text-[#475569]">
                {t(
                  'Les réponses aux questions les plus fréquentes',
                  'Answers to the most common questions'
                )}
              </p>
            </div>

            <div className="mt-9 space-y-3">
              {visibleFaqs.map((item, idx) => {
                const isOpen = openFaqIndex === idx;
                return (
                  <div
                    key={item.question}
                    className="overflow-hidden rounded-xl border border-[#E2E7F0] bg-white"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                      aria-expanded={isOpen}
                      className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left cursor-pointer hover:bg-[#F8FAFD] transition-colors"
                    >
                      <span className="text-sm font-semibold text-[#0B162C]">{item.question}</span>
                      <ChevronDown
                        className={`w-4 h-4 shrink-0 text-[#475569] transition-transform ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                    {isOpen ? (
                      <div className="border-t border-[#EEF2F7] px-5 py-4 text-xs sm:text-sm text-[#475569] leading-relaxed">
                        {item.answer}
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>

            {LANDING_FAQ_ITEMS.length > 4 ? (
              <div className="mt-6 text-center">
                <button
                  type="button"
                  onClick={() => setShowAllFaq((s) => !s)}
                  className="text-xs font-semibold text-[#1D56EB] hover:underline cursor-pointer"
                >
                  {showAllFaq ? 'Afficher moins de questions' : 'Voir toutes les questions'}
                </button>
              </div>
            ) : null}
          </div>
        </section>

        {/* 9. Besoin d'Aide ? (Vivid royal-blue rounded banner matching video) */}
        <section className="bg-white pb-16 px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-5xl rounded-2xl bg-gradient-to-r from-[#1D56EB] to-[#1A43B5] p-6 sm:p-10 text-white">
            <div className="grid grid-cols-1 gap-6 md:grid-cols-12 items-center">
              <div className="md:col-span-7 space-y-3">
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
                  {t('Besoin d’Aide ?', 'Need Help?')}
                </h2>
                <p className="text-sm text-blue-100 leading-relaxed max-w-md">
                  {t(
                    'Notre équipe est disponible pour accompagner votre préparation et répondre à vos questions sur la plateforme TCF Canada Pro.',
                    'Our team is available to support your preparation and answer your questions about TCF Canada Pro.'
                  )}
                </p>
                <div className="pt-1 flex items-center gap-2 text-xs text-blue-100">
                  <Mail className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>
                    {t(
                      'Coordonnées officielles renseignées par l’administration',
                      'Official contact details provided by administration'
                    )}
                  </span>
                </div>
              </div>

              <div className="md:col-span-5">
                <div className="rounded-xl bg-white/12 border border-white/20 p-5 text-center backdrop-blur-xs">
                  <h3 className="font-display text-base font-semibold text-white">
                    {t('Une question ?', 'Have a question?')}
                  </h3>
                  <p className="mt-1.5 text-xs text-blue-100 leading-relaxed">
                    {t(
                      'Créez votre compte candidat pour accéder au tableau de bord et à votre suivi.',
                      'Create your candidate account to access your dashboard and progress tracking.'
                    )}
                  </p>
                  <Link
                    to="/register"
                    className="mt-4 inline-flex items-center justify-center gap-1.5 rounded-lg bg-white px-5 py-2 text-xs font-bold text-[#1D56EB] hover:bg-blue-50 transition-colors"
                  >
                    <span>{t('Commencer maintenant', 'Get started')}</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
