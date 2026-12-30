import { useEffect, useState, type FormEvent } from 'react';
import { Laptop, CheckCircle2, AlertCircle, RefreshCw } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { EmptyState } from '../../components/shared/EmptyState';
import { ErrorState } from '../../components/shared/ErrorState';
import { StatusText } from '../../components/shared/StatusText';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { listRegisteredDevices, updateCandidateProfile } from '../../services/supabase/database';
import { registerCurrentDevice } from '../../services/supabase/auth';
import { SUPABASE_PROJECT_META } from '../../config/constants';
import type { RegisteredDevice } from '../../types';

export function ProfileDevicesPage() {
  const { user, profile, isConfigured, refreshProfile } = useAuth();
  const { lang, t } = useLanguage();
  const [fullName, setFullName] = useState(profile?.fullName || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [devices, setDevices] = useState<RegisteredDevice[]>([]);
  const [devicesLoading, setDevicesLoading] = useState(false);
  const [devicesError, setDevicesError] = useState<string | null>(null);
  const [deviceFeedback, setDeviceFeedback] = useState<string | null>(null);
  const [registeringDevice, setRegisteringDevice] = useState(false);

  const locale = lang === 'fr' ? 'fr-FR' : 'en-CA';

  useEffect(() => {
    setFullName(profile?.fullName || '');
    setPhone(profile?.phone || '');
  }, [profile]);

  async function loadDevices() {
    if (!isConfigured || !user) return;
    setDevicesLoading(true);
    setDevicesError(null);
    const res = await listRegisteredDevices(user.id);
    if (res.error) {
      setDevices([]);
      setDevicesError(res.error);
    } else {
      setDevices(res.data ?? []);
    }
    setDevicesLoading(false);
  }

  useEffect(() => {
    if (!isConfigured || !user) return;
    let mounted = true;
    setDevicesLoading(true);
    setDevicesError(null);
    listRegisteredDevices(user.id).then((res) => {
      if (!mounted) return;
      if (res.error) {
        setDevicesError(res.error);
        setDevices([]);
      } else {
        setDevices(res.data ?? []);
      }
      setDevicesLoading(false);
    });
    return () => {
      mounted = false;
    };
  }, [isConfigured, user]);

  async function handleSaveProfile(e: FormEvent) {
    e.preventDefault();
    setFeedback(null);
    if (!user) {
      setFeedback({
        type: 'err',
        text: t(
          'Connectez-vous à votre compte pour enregistrer les modifications de votre profil.',
          'Sign in with a connected account to save profile changes.'
        ),
      });
      return;
    }

    setSaving(true);
    const res = await updateCandidateProfile(user.id, {
      fullName,
      phone,
    });
    setSaving(false);

    if (res.error) {
      setFeedback({ type: 'err', text: res.error });
    } else {
      await refreshProfile();
      setFeedback({
        type: 'ok',
        text: t('Votre profil a bien été mis à jour.', 'Profile updated successfully.'),
      });
    }
  }

  async function handleRegisterDevice() {
    setDeviceFeedback(null);
    setRegisteringDevice(true);
    const outcome = await registerCurrentDevice();
    setRegisteringDevice(false);
    if (outcome.error) {
      setDeviceFeedback(outcome.error);
      return;
    }
    setDeviceFeedback(
      t(
        'Cet appareil a été vérifié et autorisé pour votre compte.',
        'Current device verified and authorized for your account.'
      )
    );
    if (user) {
      const list = await listRegisteredDevices(user.id);
      if (list.data) setDevices(list.data);
    }
  }

  return (
    <AppShell
      variant="candidate"
      breadcrumb={t('Espace candidat / Compte', 'Candidate Space / Account')}
      sectionTitle={t('Profil et appareils', 'Profile & Devices')}
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Profile Form */}
        <section className="lg:col-span-6 rounded-xl border border-[#E2E7F0] bg-white p-6">
          <h2 className="font-display text-lg font-semibold text-[#0B162C]">
            {t('Informations personnelles', 'Personal profile')}
          </h2>
          <p className="mt-1 text-xs text-[#64748B]">
            {t(
              'Vos modifications sont enregistrées de façon sécurisée sur votre compte.',
              'Updates are persisted securely to your account.'
            )}
          </p>

          <form onSubmit={handleSaveProfile} className="mt-5 space-y-4">
            <div>
              <label htmlFor="prof-email" className="block text-sm font-medium text-[#1E293B]">
                {t('Adresse courriel', 'Email address')}
              </label>
              <input
                id="prof-email"
                type="email"
                disabled
                value={user?.email || ''}
                placeholder={t('Non connecté', 'Not signed in')}
                className="mt-1.5 w-full rounded-lg border border-[#E2E7F0] bg-[#F8FAFD] px-3.5 py-2.5 text-sm text-[#475569]"
              />
            </div>

            <div>
              <label htmlFor="prof-name" className="block text-sm font-medium text-[#1E293B]">
                {t('Nom complet', 'Full name')}
              </label>
              <input
                id="prof-name"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder={t('Nom et prénom du candidat', 'Candidate full name')}
                className="mt-1.5 w-full rounded-lg border border-[#CBD3E1] bg-white px-3.5 py-2.5 text-sm text-[#0B162C] focus:border-[#2563EB] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="prof-phone" className="block text-sm font-medium text-[#1E293B]">
                  {t('Numéro de téléphone', 'Phone number')}
                </label>
                <input
                  id="prof-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+237 ..."
                  className="mt-1.5 w-full rounded-lg border border-[#CBD3E1] bg-white px-3.5 py-2.5 text-sm text-[#0B162C] focus:border-[#2563EB] focus:outline-none"
                />
              </div>

              <div>
                <div className="block text-sm font-medium text-[#1E293B]">
                  {t('Statut du compte', 'Account status')}
                </div>
                <div className="mt-1.5 flex h-[42px] items-center rounded-lg border border-[#E2E7F0] bg-[#F8FAFD] px-3.5">
                  <StatusText
                    tone={
                      profile?.accountStatus === 'active'
                        ? 'success'
                        : profile?.accountStatus === 'suspended' ||
                            profile?.accountStatus === 'restricted'
                          ? 'warning'
                          : 'neutral'
                    }
                    label={
                      profile?.accountStatus === 'active'
                        ? t('Actif', 'Active')
                        : profile?.accountStatus === 'suspended'
                          ? t('Suspendu', 'Suspended')
                          : profile?.accountStatus === 'restricted'
                            ? t('Restreint', 'Restricted')
                            : profile?.accountStatus || t('Non chargé', 'Not loaded')
                    }
                  />
                </div>
              </div>
            </div>

            {feedback ? (
              <div
                role={feedback.type === 'err' ? 'alert' : 'status'}
                className={`flex items-start gap-2 rounded-lg border px-3.5 py-2.5 text-xs ${
                  feedback.type === 'ok'
                    ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#166534]'
                    : 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
                }`}
              >
                {feedback.type === 'ok' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                )}
                <span>{feedback.text}</span>
              </div>
            ) : null}

            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-[#2563EB] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#1D4ED8] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {saving ? t('Enregistrement...', 'Saving...') : t('Enregistrer les modifications', 'Save Changes')}
            </button>
          </form>
        </section>

        {/* Registered Devices */}
        <section className="lg:col-span-6 space-y-4">
          <div className="rounded-xl border border-[#E2E7F0] bg-white p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-lg font-semibold text-[#0B162C]">
                  {t('Appareils autorisés', 'Registered devices')}
                </h2>
                <p className="mt-1 text-xs text-[#64748B]">
                  {t(
                    `Maximum ${SUPABASE_PROJECT_META.maxActiveDevices} appareils actifs autorisés simultanément par compte.`,
                    `Maximum ${SUPABASE_PROJECT_META.maxActiveDevices} active devices enforced per account.`
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={handleRegisterDevice}
                disabled={registeringDevice}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD3E1] bg-white px-3.5 py-2 text-xs font-medium text-[#0B162C] hover:bg-[#F4F6FA] transition-colors cursor-pointer whitespace-nowrap"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {registeringDevice
                    ? t('Vérification...', 'Verifying...')
                    : t('Vérifier cet appareil', 'Register This Device')}
                </span>
              </button>
            </div>

            {deviceFeedback ? (
              <div className="mt-4 rounded-lg border border-[#CBD3E1] bg-[#F8FAFD] px-3.5 py-2.5 text-xs text-[#334155]">
                {deviceFeedback}
              </div>
            ) : null}

            <div className="mt-5">
              {devicesLoading ? (
                <div className="h-32 animate-pulse rounded-xl bg-[#E8ECF3]" />
              ) : devicesError ? (
                <ErrorState
                  title={t(
                    'Impossible de charger vos appareils',
                    'Unable to load your registered devices'
                  )}
                  message={devicesError}
                  onRetry={loadDevices}
                  retrying={devicesLoading}
                />
              ) : devices.length === 0 ? (
                <EmptyState
                  icon={Laptop}
                  title={t('Aucun appareil chargé', 'No registered devices loaded')}
                  description={t(
                    'Les appareils associés à votre compte apparaîtront ici après vérification de votre session.',
                    'Active device slots associated with your account will appear here after signing in.'
                  )}
                />
              ) : (
                <ul className="divide-y divide-[#EEF2F7] border-y border-[#EEF2F7]">
                  {devices.map((device) => (
                    <li
                      key={device.id}
                      className="flex items-center justify-between gap-4 py-3.5 text-sm"
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-[#0B162C] truncate">
                          {device.deviceLabel}
                        </div>
                        <div className="text-xs text-[#64748B] font-mono">
                          {t('Dernière activité : ', 'Last active: ')}
                          {new Date(device.lastSeenAt).toLocaleString(locale)}
                        </div>
                      </div>
                      <StatusText
                        tone={device.isActive ? 'success' : 'neutral'}
                        label={device.isActive ? t('Actif', 'Active') : t('Inactif', 'Inactive')}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
