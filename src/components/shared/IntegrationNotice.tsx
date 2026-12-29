import { Database, AlertCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { SUPABASE_PROJECT_META } from '../../config/constants';
import { useLanguage } from '../../context/LanguageContext';

interface IntegrationNoticeProps {
  scope?: string;
  className?: string;
  forceShow?: boolean;
}

export function IntegrationNotice({
  scope,
  className = '',
  forceShow = false,
}: IntegrationNoticeProps) {
  const { isConfigured } = useAuth();
  const { t } = useLanguage();

  if (isConfigured && !forceShow) {
    return null;
  }

  const resolvedScope = scope ?? t('cet espace', 'this view');

  return (
    <div
      role="status"
      className={`flex items-start gap-3 rounded-lg border border-[#CBD3E1] bg-[#F8FAFD] px-4 py-3 text-sm text-[#1E293B] ${className}`}
    >
      {isConfigured ? (
        <Database className="w-4 h-4 mt-0.5 shrink-0 text-[#1D56EB]" aria-hidden="true" />
      ) : (
        <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-[#B45309]" aria-hidden="true" />
      )}
      <div className="min-w-0">
        <p className="font-medium text-[#0B162C]">
          {t(
            `Connexion Supabase en attente — ${SUPABASE_PROJECT_META.projectName} (${SUPABASE_PROJECT_META.region})`,
            `Pending Supabase connection — ${SUPABASE_PROJECT_META.projectName} (${SUPABASE_PROJECT_META.region})`
          )}
        </p>
        <p className="mt-0.5 text-xs text-[#475569] leading-relaxed">
          {t(
            `Les opérations de données pour ${resolvedScope} seront activées dès que les identifiants du projet ${SUPABASE_PROJECT_META.projectRef} seront configurés. Aucune donnée fictive n’est affichée.`,
            `Data operations for ${resolvedScope} will activate once credentials for project ${SUPABASE_PROJECT_META.projectRef} are configured. No mock data is displayed.`
          )}
        </p>
      </div>
    </div>
  );
}
