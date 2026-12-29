import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { AuthLayout } from './AuthLayout';
import { signUpWithEmail } from '../../services/supabase/auth';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';

export function RegisterPage() {
  const { isConfigured } = useAuth();
  const { t } = useLanguage();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (password.length < 8) {
      setErrorMessage(
        t(
          'Le mot de passe doit contenir au moins 8 caractères.',
          'Password must be at least 8 characters long.'
        )
      );
      return;
    }
    if (password !== confirmPassword) {
      setErrorMessage(
        t('Les mots de passe ne correspondent pas.', 'Passwords do not match.')
      );
      return;
    }

    setSubmitting(true);
    const result = await signUpWithEmail({
      fullName: fullName.trim(),
      email: email.trim(),
      password,
    });
    setSubmitting(false);

    if (result.error) {
      setErrorMessage(result.error);
      return;
    }

    setSuccessMessage(
      result.data?.requiresEmailConfirmation
        ? t(
            'Compte créé. Consultez votre messagerie pour confirmer votre adresse avant de vous connecter.',
            'Account created. Please check your inbox to confirm your email before signing in.'
          )
        : t(
            'Compte créé avec succès. Vous pouvez maintenant vous connecter.',
            'Account created successfully. You can now sign in.'
          )
    );
  }

  return (
    <AuthLayout
      title={t('Créer un compte candidat', 'Create candidate account')}
      subtitle={t(
        'Inscrivez-vous pour préparer les quatre épreuves du TCF Canada.',
        'Register with your email to prepare across all four TCF Canada modules.'
      )}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="reg-name" className="block text-sm font-medium text-[#1E293B]">
            {t('Nom complet', 'Full name')}
          </label>
          <input
            id="reg-name"
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder={t('Votre nom complet', 'Your full name')}
            className="mt-1.5 w-full rounded-lg border border-[#CBD3E1] bg-white px-3.5 py-2.5 text-sm text-[#0B162C] placeholder:text-[#94A3B8] focus:border-[#1D56EB] focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="reg-email" className="block text-sm font-medium text-[#1E293B]">
            {t('Adresse e-mail', 'Email address')}
          </label>
          <input
            id="reg-email"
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
          <label htmlFor="reg-password" className="block text-sm font-medium text-[#1E293B]">
            {t('Mot de passe', 'Password')}
          </label>
          <input
            id="reg-password"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={t('Minimum 8 caractères', 'Minimum 8 characters')}
            className="mt-1.5 w-full rounded-lg border border-[#CBD3E1] bg-white px-3.5 py-2.5 text-sm text-[#0B162C] placeholder:text-[#94A3B8] focus:border-[#1D56EB] focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="reg-confirm" className="block text-sm font-medium text-[#1E293B]">
            {t('Confirmer le mot de passe', 'Confirm password')}
          </label>
          <input
            id="reg-confirm"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder={t('Répétez votre mot de passe', 'Repeat your password')}
            className="mt-1.5 w-full rounded-lg border border-[#CBD3E1] bg-white px-3.5 py-2.5 text-sm text-[#0B162C] placeholder:text-[#94A3B8] focus:border-[#1D56EB] focus:outline-none"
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

        {successMessage ? (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] px-3.5 py-2.5 text-xs text-[#166534]"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{successMessage}</span>
          </div>
        ) : null}

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-lg bg-[#1D56EB] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#1746C4] disabled:opacity-60 transition-colors cursor-pointer"
        >
          {submitting
            ? t('Création du compte…', 'Creating account...')
            : isConfigured
              ? t('Créer mon compte', 'Create Account')
              : t('Créer mon compte (configuration en attente)', 'Create Account (Pending Supabase)')}
        </button>

        <p className="pt-2 text-center text-sm text-[#475569]">
          {t('Déjà inscrit ?', 'Already registered?')}{' '}
          <Link to="/login" className="font-medium text-[#1D56EB] hover:text-[#1746C4]">
            {t('Se connecter', 'Sign in')}
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}
