import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, Laptop, ArrowLeft } from 'lucide-react';
import { SUPABASE_PROJECT_META } from '../../config/constants';
import { IntegrationNotice } from '../../components/shared/IntegrationNotice';
import { LanguageSwitcher, useLanguage } from '../../context/LanguageContext';

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  children: ReactNode;
}

export function AuthLayout({ title, subtitle, children }: AuthLayoutProps) {
  const { t } = useLanguage();

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-[#F4F6FA]">
      <div className="hidden lg:flex lg:col-span-5 flex-col justify-between bg-[#0B162C] p-10 text-white">
        <div className="flex items-center justify-between gap-4">
          <Link
            to="/"
            className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap"
          >
            TCF Canada Pro
          </Link>
          <LanguageSwitcher variant="dark" />
        </div>

        <div className="space-y-6 max-w-sm">
          <h2 className="font-display text-3xl font-bold leading-tight tracking-tight">
            {t(
              'Une préparation structurée aux quatre épreuves du TCF Canada',
              'Focused preparation across all four TCF Canada modules'
            )}
          </h2>
          <div className="space-y-4 text-sm text-slate-300">
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-4 h-4 text-[#60A5FA] shrink-0 mt-0.5" aria-hidden="true" />
              <p>
                {t(
                  `Authentification sécurisée sur le projet ${SUPABASE_PROJECT_META.projectName} (${SUPABASE_PROJECT_META.region}).`,
                  `Authentication runs through Supabase Auth on project ${SUPABASE_PROJECT_META.projectName} (${SUPABASE_PROJECT_META.region}).`
                )}
              </p>
            </div>
            <div className="flex items-start gap-3">
              <Laptop className="w-4 h-4 text-[#60A5FA] shrink-0 mt-0.5" aria-hidden="true" />
              <p>
                {t(
                  'Chaque compte candidat autorise au maximum deux appareils actifs vérifiés côté serveur.',
                  'Each candidate account supports up to two active devices verified server-side.'
                )}
              </p>
            </div>
          </div>
        </div>

        <div className="text-xs text-slate-400">
          © {new Date().getFullYear()} TCF CANADA PRO
        </div>
      </div>

      <div className="lg:col-span-7 flex flex-col justify-center px-4 py-10 sm:px-8 lg:px-16">
        <div className="mx-auto w-full max-w-md">
          <div className="mb-6 flex items-center justify-between gap-4">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#475569] hover:text-[#0B162C]"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t('Retour à l’accueil', 'Back to homepage')}</span>
            </Link>
            <div className="lg:hidden">
              <LanguageSwitcher variant="light" />
            </div>
          </div>

          <div className="rounded-xl border border-[#E2E7F0] bg-white p-6 sm:p-8">
            <h1 className="font-display text-2xl font-bold tracking-tight text-[#0B162C]">
              {title}
            </h1>
            <p className="mt-1.5 text-sm text-[#475569]">{subtitle}</p>

            <IntegrationNotice scope={t('l’authentification', 'authentication')} className="mt-5" />

            <div className="mt-6">{children}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
