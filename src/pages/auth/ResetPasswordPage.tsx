import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { AuthLayout } from './AuthLayout';
import { updateUserPassword } from '../../services/supabase/auth';
import { useLanguage } from '../../context/LanguageContext';

export function ResetPasswordPage() {
  const { t } = useLanguage();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [updated, setUpdated] = useState(false);

  useEffect(() => {
    const hashRaw = window.location.hash.startsWith('#')
      ? window.location.hash.slice(1)
      : window.location.hash;
    const hashParams = new URLSearchParams(hashRaw);
    const errorCode = hashParams.get('error_code');
    const errorDescription = hashParams.get('error_description');
    if (errorCode === 'otp_expired') {
      setErrorMessage(
        t(
          'Ce lien de réinitialisation est invalide ou a expiré. Demandez un nouveau lien depuis « Mot de passe oublié ? ».',
          'This reset link is invalid or has expired. Request a new link from Forgot password.'
        )
      );
      window.history.replaceState(null, '', window.location.pathname);
    } else if (errorDescription) {
      setErrorMessage(decodeURIComponent(errorDescription.replace(/\+/g, ' ')));
      window.history.replaceState(null, '', window.location.pathname);
    }
  }, [t]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setErrorMessage(null);
    if (password.length < 8) {
      setErrorMessage(
        t(
          'Le nouveau mot de passe doit contenir au moins 8 caractères.',
          'New password must contain at least 8 characters.'
        )
      );
      return;
    }
    if (password !== confirm) {
      setErrorMessage(
        t('Les mots de passe ne correspondent pas.', 'Passwords do not match.')
      );
      return;
    }

    setSubmitting(true);
    const result = await updateUserPassword(password);
    setSubmitting(false);

    if (result.error) {
      setErrorMessage(result.error);
      return;
    }
    setUpdated(true);
  }

  return (
    <AuthLayout
      title={t('Nouveau mot de passe', 'Set a new password')}
      subtitle={t(
        'Définissez un nouveau mot de passe après avoir suivi votre lien de récupération.',
        'Update your candidate password after following the recovery link.'
      )}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="new-password" className="block text-sm font-medium text-[#1E293B]">
            {t('Nouveau mot de passe', 'New password')}
          </label>
          <input
            id="new-password"
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-[#CBD3E1] bg-white px-3.5 py-2.5 text-sm text-[#0B162C] focus:border-[#1D56EB] focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="confirm-new-password" className="block text-sm font-medium text-[#1E293B]">
            {t('Confirmer le nouveau mot de passe', 'Confirm new password')}
          </label>
          <input
            id="confirm-new-password"
            type="password"
            required
            minLength={8}
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-[#CBD3E1] bg-white px-3.5 py-2.5 text-sm text-[#0B162C] focus:border-[#1D56EB] focus:outline-none"
          />
        </div>

        {errorMessage ? (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#991B1B]"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        ) : null}

        {updated ? (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] px-3.5 py-2.5 text-xs text-[#166534]"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              {t('Votre mot de passe a été mis à jour.', 'Your password has been updated.')}
            </span>
          </div>
        ) : null}

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-lg bg-[#1D56EB] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#1746C4] disabled:opacity-60 transition-colors cursor-pointer"
        >
          {submitting
            ? t('Mise à jour…', 'Updating...')
            : t('Mettre à jour', 'Update Password')}
        </button>

        <p className="pt-2 text-center text-sm text-[#475569]">
          <Link to="/login" className="font-medium text-[#1D56EB] hover:text-[#1746C4]">
            {t('Retour à la connexion', 'Return to login')}
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}
