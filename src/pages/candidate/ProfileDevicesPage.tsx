import { useEffect, useState, type FormEvent } from 'react';
import { Laptop, CheckCircle2, AlertCircle, RefreshCw } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { EmptyState } from '../../components/shared/EmptyState';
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
  const [targetNclc, setTargetNclc] = useState<string>(
    profile?.targetNclc ? String(profile.targetNclc) : ''
  );
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [devices, setDevices] = useState<RegisteredDevice[]>([]);
  const [deviceFeedback, setDeviceFeedback] = useState<string | null>(null);
  const [registeringDevice, setRegisteringDevice] = useState(false);

  const locale = lang === 'fr' ? 'fr-FR' : 'en-CA';

  useEffect(() => {
    setFullName(profile?.fullName || '');
    setPhone(profile?.phone || '');
    setTargetNclc(profile?.targetNclc ? String(profile.targetNclc) : '');
  }, [profile]);

  useEffect(() => {
    if (!isConfigured || !user) return;
    let mounted = true;
    listRegisteredDevices(user.id).then((res) => {
      if (!mounted) return;
      if (res.error) {
        setDeviceFeedback(res.error);
        setDevices([]);
      } else if (res.data) {
        setDevices(res.data);
      }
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
    const parsedNclc = targetNclc ? Number(targetNclc) : null;
    const res = await updateCandidateProfile(user.id, {
      fullName,
      phone,
      targetNclc: parsedNclc && Number.isFinite(parsedNclc) ? parsedNclc : null,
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
                <label htmlFor="prof-nclc" className="block text-sm font-medium text-[#1E293B]">
                  {t('Niveau NCLC visé', 'Target NCLC level')}
                </label>
                <select
                  id="prof-nclc"
                  value={targetNclc}
                  onChange={(e) => setTargetNclc(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-[#CBD3E1] bg-white px-3.5 py-2.5 text-sm text-[#0B162C] focus:border-[#2563EB] focus:outline-none"
                >
                  <option value="">{t('Non défini', 'Not specified')}</option>
                  {[4, 5, 6, 7, 8, 9, 10].map((lvl) => (
                    <option key={lvl} value={lvl}>
                      NCLC {lvl}
                    </option>
                  ))}
                </select>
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
              {devices.length === 0 ? (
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
