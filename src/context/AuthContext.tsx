import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import {
  getSupabaseClient,
  initSupabaseConfig,
  isSupabaseConfigured,
  PENDING_SUPABASE_MESSAGE,
} from '../services/supabase/client';
import {
  fetchUserProfile,
  fetchUserRoles,
  registerCurrentDevice,
  signInWithEmail,
  signOutCurrentUser,
} from '../services/supabase/auth';
import { isFounderAccount } from '../config/constants';
import type { UserProfile, UserRole } from '../types';

export type DeviceStatus = 'idle' | 'verified' | 'rejected' | 'error';

interface AuthContextValue {
  isConfigured: boolean;
  loading: boolean;
  user: User | null;
  session: Session | null;
  profile: UserProfile | null;
  roles: UserRole[];
  deviceStatus: DeviceStatus;
  deviceError: string | null;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  isFounder: boolean;
  signIn: (
    email: string,
    password: string
  ) => Promise<{
    ok: boolean;
    error: string | null;
    deviceStatus: DeviceStatus;
    roles: UserRole[];
  }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [configured, setConfigured] = useState<boolean>(isSupabaseConfigured);
  const [loading, setLoading] = useState<boolean>(true);
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [roles, setRoles] = useState<UserRole[]>([]);
  const [deviceStatus, setDeviceStatus] = useState<DeviceStatus>('idle');
  const [deviceError, setDeviceError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    let unsubscribe: (() => void) | null = null;

    async function bootstrap() {
      const ready = await initSupabaseConfig();
      if (!mounted) return;
      setConfigured(ready);

      const client = getSupabaseClient();
      if (!ready || !client) {
        setLoading(false);
        return;
      }

      async function hydrateSession(activeSession: Session | null) {
        if (!mounted) return;
        if (!activeSession?.user) {
          setSession(null);
          setUser(null);
          setProfile(null);
          setRoles([]);
          setDeviceStatus('idle');
          setDeviceError(null);
          setLoading(false);
          return;
        }

        // Allow password recovery links to update the password without prematurely
        // granting verified access to protected candidate/admin routes.
        const isRecoveryFlow =
          window.location.pathname === '/reset-password' ||
          window.location.hash.includes('type=recovery');
        if (isRecoveryFlow) {
          setSession(activeSession);
          setUser(activeSession.user);
          setDeviceStatus('idle');
          setDeviceError(null);
          setLoading(false);
          return;
        }

        // Verify device on hydrated session so restored tokens never bypass the 2-device cap.
        const deviceRes = await registerCurrentDevice();
        if (!mounted) return;
        const dState = deviceRes.data?.state ?? 'error';
        if (dState !== 'verified') {
          await client!.auth.signOut();
          if (!mounted) return;
          setSession(null);
          setUser(null);
          setProfile(null);
          setRoles([]);
          setDeviceStatus(dState);
          setDeviceError(
            deviceRes.data?.message || deviceRes.error || 'La vérification de l’appareil a échoué.'
          );
          setLoading(false);
          return;
        }

        const [profileRes, rolesRes] = await Promise.all([
          fetchUserProfile(activeSession.user.id),
          fetchUserRoles(activeSession.user.id),
        ]);
        if (!mounted) return;
        if (profileRes.data?.accountStatus === 'suspended') {
          await client!.auth.signOut();
          if (!mounted) return;
          setSession(null);
          setUser(null);
          setProfile(null);
          setRoles([]);
          setDeviceStatus('rejected');
          setDeviceError(
            profileRes.data.restrictionReason ||
              'Votre compte est actuellement suspendu. Veuillez contacter l’administration.'
          );
          setLoading(false);
          return;
        }
        setSession(activeSession);
        setUser(activeSession.user);
        setDeviceStatus('verified');
        setDeviceError(null);
        setProfile(profileRes.data ?? null);
        setRoles(rolesRes.error ? [] : (rolesRes.data ?? []));
        setLoading(false);
      }

      const { data } = await client.auth.getSession();
      await hydrateSession(data.session ?? null);

      const { data: subscription } = client.auth.onAuthStateChange((event, nextSession) => {
        if (!mounted) return;
        if (event === 'SIGNED_OUT') {
          setSession(null);
          setUser(null);
          setProfile(null);
          setRoles([]);
          setDeviceStatus('idle');
          setDeviceError(null);
          return;
        }
        if (event === 'PASSWORD_RECOVERY' && nextSession) {
          setSession(nextSession);
          setUser(nextSession.user);
          setDeviceStatus('idle');
          setDeviceError(null);
          return;
        }
        if (event === 'TOKEN_REFRESHED' && nextSession) {
          setSession(nextSession);
          setUser(nextSession.user);
          Promise.all([
            fetchUserProfile(nextSession.user.id),
            fetchUserRoles(nextSession.user.id),
          ]).then(async ([profileRes, rolesRes]) => {
            if (!mounted) return;
            if (profileRes.data?.accountStatus === 'suspended') {
              await client.auth.signOut();
              if (!mounted) return;
              setSession(null);
              setUser(null);
              setProfile(null);
              setRoles([]);
              setDeviceStatus('rejected');
              setDeviceError(
                'Votre compte est actuellement suspendu. Veuillez contacter l’administration.'
              );
              return;
            }
            if (profileRes.data) setProfile(profileRes.data);
            setRoles(rolesRes.error ? [] : (rolesRes.data ?? []));
          });
        }
      });

      unsubscribe = () => subscription.subscription.unsubscribe();
    }

    bootstrap();

    return () => {
      mounted = false;
      if (unsubscribe) unsubscribe();
    };
  }, []);

  const isSuperAdmin = roles.includes('super_admin');
  const isAdmin = isSuperAdmin || roles.includes('admin');
  const isFounder = isSuperAdmin && isFounderAccount(user?.id, user?.email || profile?.email);

  const value = useMemo<AuthContextValue>(
    () => ({
      isConfigured: configured,
      loading,
      user,
      session,
      profile,
      roles,
      deviceStatus,
      deviceError,
      isAdmin,
      isSuperAdmin,
      isFounder,
      async signIn(email: string, password: string) {
        if (!configured) {
          return {
            ok: false,
            error: PENDING_SUPABASE_MESSAGE,
            deviceStatus: 'idle',
            roles: [],
          };
        }
        const res = await signInWithEmail(email, password);
        if (res.error || !res.data) {
          const isDeviceErr =
            res.error?.toLowerCase().includes('device') ||
            res.error?.toLowerCase().includes('limit') ||
            res.error?.toLowerCase().includes('appareil');
          const nextState: DeviceStatus = isDeviceErr ? 'rejected' : 'error';
          setDeviceStatus(isDeviceErr ? 'rejected' : 'idle');
          setDeviceError(isDeviceErr ? res.error : null);
          return {
            ok: false,
            error: res.error || 'Échec de l’authentification.',
            deviceStatus: nextState,
            roles: [],
          };
        }

        const [profileRes, rolesRes] = await Promise.all([
          fetchUserProfile(res.data.user.id),
          fetchUserRoles(res.data.user.id),
        ]);

        if (profileRes.data?.accountStatus === 'suspended') {
          await signOutCurrentUser();
          setSession(null);
          setUser(null);
          setProfile(null);
          setRoles([]);
          setDeviceStatus('rejected');
          const msg =
            'Votre compte est actuellement suspendu. Veuillez contacter l’administration.';
          setDeviceError(msg);
          return { ok: false, error: msg, deviceStatus: 'rejected', roles: [] };
        }

        const resolvedRoles = rolesRes.error ? [] : (rolesRes.data ?? []);
        setSession(res.data.session);
        setUser(res.data.user);
        setDeviceStatus('verified');
        setDeviceError(null);
        setProfile(profileRes.data ?? null);
        setRoles(resolvedRoles);

        return { ok: true, error: null, deviceStatus: 'verified', roles: resolvedRoles };
      },
      async signOut() {
        if (!configured) return;
        await signOutCurrentUser();
        setSession(null);
        setUser(null);
        setProfile(null);
        setRoles([]);
        setDeviceStatus('idle');
        setDeviceError(null);
      },
      async refreshProfile() {
        if (!configured || !user) return;
        const [profileRes, rolesRes] = await Promise.all([
          fetchUserProfile(user.id),
          fetchUserRoles(user.id),
        ]);
        if (profileRes.data?.accountStatus === 'suspended') {
          await signOutCurrentUser();
          setSession(null);
          setUser(null);
          setProfile(null);
          setRoles([]);
          setDeviceStatus('rejected');
          setDeviceError(
            'Votre compte est actuellement suspendu. Veuillez contacter l’administration.'
          );
          return;
        }
        if (profileRes.data) setProfile(profileRes.data);
        setRoles(rolesRes.error ? [] : (rolesRes.data ?? []));
      },
    }),
    [configured, loading, user, session, profile, roles, deviceStatus, deviceError, isAdmin, isSuperAdmin, isFounder]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
