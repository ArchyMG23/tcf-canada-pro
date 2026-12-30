import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { AuthLayout } from './AuthLayout';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { resendConfirmationEmail } from '../../services/supabase/auth';

export function LoginPage() {
  const { signIn, isConfigured, deviceError } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [showResend, setShowResend] = useState(false);
  const [resending, setResending] = useState(false);

  useEffect(() => {
    const hashRaw = window.location.hash.startsWith('#')
      ? window.location.hash.slice(1)
      : window.location.hash;
    const hashParams = new URLSearchParams(hashRaw);
    const searchParams = new URLSearchParams(window.location.search);

    const errorCode = hashParams.get('error_code') || searchParams.get('error_code');
    const error = hashParams.get('error') || searchParams.get('error');
    const errorDescription =
      hashParams.get('error_description') || searchParams.get('error_description');
    const callbackType = hashParams.get('type') || searchParams.get('type');

    if (error || errorCode) {
      if (errorCode === 'otp_expired') {
        setErrorMessage(
          t(
            'Ce lien de confirmation est invalide ou a expiré. Saisissez votre adresse e-mail ci-dessous pour recevoir un nouveau lien.',
            'This confirmation link is invalid or has expired. Enter your email below to request a new link.'
          )
        );
        setShowResend(true);
      } else {
        setErrorMessage(
          errorDescription
            ? decodeURIComponent(errorDescription.replace(/\+/g, ' '))
            : t(
                'La validation du lien d’authentification a échoué. Veuillez réessayer.',
                'Authentication link validation failed. Please try again.'
              )
        );
      }
      window.history.replaceState(null, '', window.location.pathname);
    } else if (callbackType === 'signup') {
      setInfoMessage(
        t(
          'Votre adresse e-mail a bien été confirmée. Vous pouvez maintenant vous connecter.',
          'Your email address has been confirmed. You can now sign in.'
        )
      );
      window.history.replaceState(null, '', window.location.pathname);
    }
  }, [t]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setErrorMessage(null);
    setInfoMessage(null);
    setSubmitting(true);

    const outcome = await signIn(email.trim(), password);
    setSubmitting(false);

    if (!outcome.ok) {
      setErrorMessage(outcome.error);
      if (outcome.error?.toLowerCase().includes('confirmée')) {
        setShowResend(true);
      }
      return;
    }

    if (outcome.roles.includes('super_admin')) {
      navigate('/super-admin');
    } else if (outcome.roles.includes('admin')) {
      navigate('/admin');
    } else {
      navigate('/app');
    }
  }

  async function handleResendConfirmation() {
    setErrorMessage(null);
    setInfoMessage(null);
    const trimmed = email.trim();
    if (!trimmed) {
      setErrorMessage(
        t(
          'Veuillez d’abord saisir votre adresse e-mail ci-dessus.',
          'Please enter your email address above first.'
        )
      );
      return;
    }
    setResending(true);
    const res = await resendConfirmationEmail(trimmed);
    setResending(false);
    if (res.error) {
      setErrorMessage(res.error);
      return;
    }
    setInfoMessage(
      t(
        'Un nouvel e-mail de confirmation vient d’être envoyé. Consultez votre boîte de réception.',
        'A new confirmation email has been sent. Please check your inbox.'
      )
    );
    setShowResend(false);
  }

  const displayedError = errorMessage || deviceError;

  return (
    <AuthLayout
      title={t('Connexion candidat', 'Candidate login')}
      subtitle={t(
        'Connectez-vous pour accéder à vos épreuves, vos enregistrements et votre suivi.',
        'Sign in with your Supabase account to access your modules, recordings, and history.'
      )}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="login-email" className="block text-sm font-medium text-[#1E293B]">
            {t('Adresse e-mail', 'Email address')}
          </label>
          <input
            id="login-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="candidat@exemple.com"
            className="mt-1.5 w-full rounded-lg border border-[#CBD3E1] bg-white px-3.5 py-2.5 text-sm text-[#0B162C] placeholder:text-[#94A3B8] focus:border-[#1D56EB] focus:outline-none"
          />
        </div>

        <div>
          <div className="flex items-center justify-between">
            <label htmlFor="login-password" className="block text-sm font-medium text-[#1E293B]">
              {t('Mot de passe', 'Password')}
            </label>
            <Link
              to="/forgot-password"
              className="text-xs font-medium text-[#1D56EB] hover:text-[#1746C4]"
            >
              {t('Mot de passe oublié ?', 'Forgot password?')}
            </Link>
          </div>
          <input
            id="login-password"
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={t('Saisissez votre mot de passe', 'Enter your password')}
            className="mt-1.5 w-full rounded-lg border border-[#CBD3E1] bg-white px-3.5 py-2.5 text-sm text-[#0B162C] placeholder:text-[#94A3B8] focus:border-[#1D56EB] focus:outline-none"
          />
        </div>

        {infoMessage ? (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] px-3.5 py-2.5 text-xs text-[#166534]"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{infoMessage}</span>
          </div>
        ) : null}

        {displayedError ? (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#991B1B]"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{displayedError}</span>
          </div>
        ) : null}

        {showResend && isConfigured ? (
          <button
            type="button"
            disabled={resending}
            onClick={handleResendConfirmation}
            className="w-full rounded-lg border border-[#CBD3E1] bg-white px-4 py-2 text-xs font-medium text-[#0B162C] hover:bg-[#F4F6FA] disabled:opacity-60 transition-colors cursor-pointer"
          >
            {resending
              ? t('Envoi en cours…', 'Sending...')
              : t('Renvoyer l’e-mail de confirmation', 'Resend confirmation email')}
          </button>
        ) : null}

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-lg bg-[#1D56EB] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#1746C4] disabled:opacity-60 transition-colors cursor-pointer"
        >
          {submitting
            ? t('Vérification du compte et de l’appareil…', 'Verifying account & device...')
            : isConfigured
              ? t('Se connecter', 'Sign In')
              : t('Se connecter (configuration en attente)', 'Sign In (Pending Supabase)')}
        </button>

        <p className="pt-2 text-center text-sm text-[#475569]">
          {t('Nouveau candidat ?', 'New candidate?')}{' '}
          <Link to="/register" className="font-medium text-[#1D56EB] hover:text-[#1746C4]">
            {t('Créer un compte', 'Create an account')}
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}
