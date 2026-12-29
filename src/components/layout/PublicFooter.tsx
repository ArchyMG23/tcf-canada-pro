import { Link } from 'react-router-dom';
import { Mail, MapPin } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

export function PublicFooter() {
  const { t } = useLanguage();

  return (
    <footer className="border-t border-[#E2E7F0] bg-white text-[#475569]">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
          {/* Brand column */}
          <div className="md:col-span-5 space-y-3">
            <Link to="/" className="font-display text-lg font-bold tracking-tight text-[#0B162C]">
              TCF Canada Pro
            </Link>
            <p className="text-sm text-[#475569] leading-relaxed max-w-sm">
              {t(
                'Maîtrisez les épreuves du TCF Canada grâce à une préparation structurée en conditions d’examen.',
                'Master all four TCF Canada modules with structured preparation in exam-like conditions.'
              )}
            </p>
            <div className="pt-1 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#64748B]">
              <span className="inline-flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-[#1D56EB]" aria-hidden="true" />
                <span>
                  {t(
                    'Contact configuré par l’administration',
                    'Contact details configured by administration'
                  )}
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#1D56EB]" aria-hidden="true" />
                <span>{t('En ligne', 'Online')}</span>
              </span>
            </div>
          </div>

          {/* Quick links */}
          <div className="md:col-span-3">
            <h3 className="text-xs font-bold tracking-wide uppercase text-[#0B162C]">
              {t('Liens rapides', 'Quick Links')}
            </h3>
            <ul className="mt-4 space-y-2 text-sm">
              <li>
                <a href="/#nouveautes" className="hover:text-[#1D56EB] transition-colors">
                  {t('Nouveautés', 'What’s New')}
                </a>
              </li>
              <li>
                <a href="/#epreuves" className="hover:text-[#1D56EB] transition-colors">
                  {t('Les 4 épreuves', 'The 4 Modules')}
                </a>
              </li>
              <li>
                <a href="/#offres" className="hover:text-[#1D56EB] transition-colors">
                  {t('Tarification', 'Pricing')}
                </a>
              </li>
              <li>
                <a href="/#nclc-calculator" className="hover:text-[#1D56EB] transition-colors">
                  {t('Calculateur NCLC', 'NCLC Calculator')}
                </a>
              </li>
              <li>
                <a href="/#faq" className="hover:text-[#1D56EB] transition-colors">
                  {t('Questions fréquentes', 'FAQ')}
                </a>
              </li>
            </ul>
          </div>

          {/* Access & Info */}
          <div className="md:col-span-4">
            <h3 className="text-xs font-bold tracking-wide uppercase text-[#0B162C]">
              {t('Accès et informations', 'Access & Information')}
            </h3>
            <ul className="mt-4 space-y-2 text-sm">
              <li>
                <Link to="/register" className="hover:text-[#1D56EB] transition-colors">
                  {t('Créer un compte candidat', 'Create Candidate Account')}
                </Link>
              </li>
              <li>
                <Link to="/login" className="hover:text-[#1D56EB] transition-colors">
                  {t('Connexion candidat', 'Candidate Sign In')}
                </Link>
              </li>
              <li>
                <Link to="/app" className="hover:text-[#1D56EB] transition-colors">
                  {t('Tableau de bord', 'Dashboard')}
                </Link>
              </li>
              <li>
                <Link to="/admin" className="hover:text-[#1D56EB] transition-colors">
                  {t('Administration', 'Administration')}
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 border-t border-[#EEF2F7] pt-6 text-center text-xs text-[#64748B]">
          © {new Date().getFullYear()} TCF CANADA PRO.{' '}
          {t(
            'Tous droits réservés. Plateforme indépendante de préparation — non affiliée à France Éducation International.',
            'All rights reserved. Independent preparation platform — not affiliated with France Éducation International.'
          )}
        </div>
      </div>
    </footer>
  );
}
