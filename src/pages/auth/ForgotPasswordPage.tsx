import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { AuthLayout } from './AuthLayout';
import { sendPasswordReset } from '../../services/supabase/auth';
import { useLanguage } from '../../context/LanguageContext';

export function ForgotPasswordPage() {
  const { t } = useLanguage();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setErrorMessage(null);
    setSent(false);
    setSubmitting(true);

    const result = await sendPasswordReset(email.trim());
    setSubmitting(false);

    if (result.error) {
      setErrorMessage(result.error);
      return;
    }
    setSent(true);
  }

  return (
    <AuthLayout
      title={t('Récupération de mot de passe', 'Password recovery')}
      subtitle={t(
        'Saisissez votre adresse e-mail afin de recevoir un lien de réinitialisation.',
        'Enter your registered email address to receive a password reset link.'
      )}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="reset-email" className="block text-sm font-medium text-[#1E293B]">
            {t('Adresse e-mail', 'Email address')}
          </label>
          <input
            id="reset-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="candidat@exemple.com"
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

        {sent ? (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] px-3.5 py-2.5 text-xs text-[#166534]"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              {t(
                'Si un compte correspond à cette adresse, un lien de réinitialisation a été envoyé.',
                'If an account exists for that address, a recovery link has been sent.'
              )}
            </span>
          </div>
        ) : null}

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-lg bg-[#1D56EB] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#1746C4] disabled:opacity-60 transition-colors cursor-pointer"
        >
          {submitting
            ? t('Envoi en cours…', 'Sending link...')
            : t('Envoyer le lien', 'Send Reset Link')}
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
