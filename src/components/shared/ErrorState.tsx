import { AlertCircle, RefreshCw } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
  retrying?: boolean;
  className?: string;
}

export function ErrorState({
  title,
  message,
  onRetry,
  retrying = false,
  className = '',
}: ErrorStateProps) {
  const { t } = useLanguage();

  return (
    <div
      role="alert"
      className={`flex flex-col items-center justify-center rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-6 py-10 text-center ${className}`}
    >
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-white text-[#991B1B] border border-[#FECACA]">
        <AlertCircle className="h-5 w-5" aria-hidden="true" />
      </div>
      <h3 className="text-base font-semibold text-[#991B1B]">
        {title || t('Impossible de charger les données', 'Unable to load data')}
      </h3>
      <p className="mt-1.5 max-w-md text-sm text-[#7F1D1D] leading-relaxed">{message}</p>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          disabled={retrying}
          className="mt-5 inline-flex items-center gap-2 rounded-lg border border-[#FECACA] bg-white px-4 py-2 text-xs font-medium text-[#991B1B] hover:bg-[#FEE2E2] disabled:opacity-60 transition-colors cursor-pointer"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${retrying ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>{retrying ? t('Nouvelle tentative…', 'Retrying...') : t('Réessayer', 'Retry')}</span>
        </button>
      ) : null}
    </div>
  );
}
