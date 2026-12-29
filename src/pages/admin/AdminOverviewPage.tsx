import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  CreditCard,
  FolderKanban,
  FileUp,
  CheckSquare,
  ClipboardList,
  ArrowRight,
  Database,
} from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { StatusText } from '../../components/shared/StatusText';
import { useLanguage } from '../../context/LanguageContext';
import { fetchServerConfigStatus } from '../../services/api/serverApi';
import { SUPABASE_PROJECT_META } from '../../config/constants';
import type { ServerConfigStatus } from '../../types';

export function AdminOverviewPage() {
  const { t } = useLanguage();
  const [configStatus, setConfigStatus] = useState<ServerConfigStatus | null>(null);

  useEffect(() => {
    let mounted = true;
    fetchServerConfigStatus().then((res) => {
      if (mounted && res.data) setConfigStatus(res.data);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const adminSections = [
    {
      to: '/admin/candidates',
      title: t('Comptes candidats', 'Candidate Accounts'),
      description: t(
        'Consulter les candidats inscrits, leur objectif NCLC et leurs appareils actifs.',
        'Inspect registered candidates, target NCLC levels, and active device counts.'
      ),
      icon: Users,
    },
    {
      to: '/admin/subscriptions',
      title: t('Abonnements et paiements', 'Subscriptions & Payments'),
      description: t(
        'Suivre les offres Bronze, Silver et Gold ainsi que les confirmations serveur.',
        'Review BRONZE, SILVER, and GOLD plan records and server payment confirmations.'
      ),
      icon: CreditCard,
    },
    {
      to: '/admin/content',
      title: t('Catégories, séries et exercices', 'Categories, Series & Exercises'),
      description: t(
        'Créer, modifier, publier, dépublier et archiver les contenus du TCF Canada.',
        'Create, edit, publish, unpublish, and archive TCF examination content.'
      ),
      icon: FolderKanban,
    },
    {
      to: '/admin/media',
      title: t('Médiathèque privée', 'Media Library'),
      description: t(
        'Importer les documents PDF, images, pistes audio et vidéos dans le stockage privé.',
        'Upload PDF documents, images, audio tracks, and videos to private storage.'
      ),
      icon: FileUp,
    },
    {
      to: '/admin/corrections',
      title: t('Corrections', 'Corrections'),
      description: t(
        'Rédiger les corrections pédagogiques et les associer à chaque exercice.',
        'Author reference corrections and associate each record with an exercise.'
      ),
      icon: CheckSquare,
    },
    {
      to: '/admin/sessions',
      title: t('Sessions et résultats', 'Sessions & Results'),
      description: t(
        'Examiner les tentatives des candidats, les enregistrements oraux et les évaluations.',
        'Review candidate examination attempts, oral productions, and evaluations.'
      ),
      icon: ClipboardList,
    },
  ];

  return (
    <AppShell
      variant="admin"
      breadcrumb={t('Console d’administration', 'Administration Console')}
      sectionTitle={t('Vue d’ensemble', 'Overview')}
    >
      {/* Environment Readiness Summary */}
      <section className="rounded-xl border border-[#E2E7F0] bg-white p-6">
        <div className="flex items-center gap-2.5">
          <Database className="w-5 h-5 text-[#2563EB]" aria-hidden="true" />
          <h2 className="font-display text-base font-semibold text-[#0B162C]">
            {t('État de la connexion au serveur', 'Backend Integration Readiness')}
          </h2>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 border-t border-[#EEF2F7] pt-5">
          <div>
            <div className="text-xs text-[#64748B]">{t('Projet cible', 'Target Project')}</div>
            <div className="mt-1 font-mono text-sm font-medium text-[#0B162C]">
              {SUPABASE_PROJECT_META.projectName}
            </div>
            <div className="font-mono text-[11px] text-[#64748B]">
              {SUPABASE_PROJECT_META.projectRef} · {SUPABASE_PROJECT_META.region}
            </div>
          </div>

          <div>
            <div className="text-xs text-[#64748B]">
              {t('Connexion navigateur', 'Browser Supabase Client')}
            </div>
            <div className="mt-1.5">
              <StatusText
                tone={configStatus?.clientConfigured ? 'success' : 'warning'}
                label={
                  configStatus?.clientConfigured
                    ? t('Configurée', 'Configured')
                    : t('En attente des clés', 'Pending keys')
                }
              />
            </div>
          </div>

          <div>
            <div className="text-xs text-[#64748B]">
              {t('Clé serveur administrateur', 'Server Admin Role Key')}
            </div>
            <div className="mt-1.5">
              <StatusText
                tone={configStatus?.serverAdminConfigured ? 'success' : 'warning'}
                label={
                  configStatus?.serverAdminConfigured
                    ? t('Configurée', 'Configured')
                    : t('En attente du secret', 'Pending secret')
                }
              />
            </div>
          </div>

          <div>
            <div className="text-xs text-[#64748B]">
              {t('Paiement en ligne', 'Payment Processing')}
            </div>
            <div className="mt-1.5">
              <StatusText
                tone="neutral"
                label={t('Non encore implémenté', 'Not implemented yet')}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Admin Workspaces Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {adminSections.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.to}
              to={item.to}
              className="group flex flex-col justify-between rounded-xl border border-[#E2E7F0] bg-white p-5 hover:border-[#2563EB] transition-colors"
            >
              <div>
                <div className="flex items-center justify-between">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#2563EB]">
                    <Icon className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <ArrowRight
                    className="w-4 h-4 text-[#64748B] group-hover:text-[#2563EB]"
                    aria-hidden="true"
                  />
                </div>
                <h3 className="mt-4 font-display text-base font-semibold text-[#0B162C]">
                  {item.title}
                </h3>
                <p className="mt-1.5 text-xs text-[#475569] leading-relaxed">
                  {item.description}
                </p>
              </div>
            </Link>
          );
        })}
      </div>
    </AppShell>
  );
}
