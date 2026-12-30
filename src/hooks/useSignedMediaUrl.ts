import { useEffect, useState } from 'react';
import { createSignedMediaUrl, PRIVATE_STORAGE_BUCKETS } from '../services/supabase/storage';
import type { StorageBucketName } from '../types';

export interface SignedMediaState {
  url: string | null;
  loading: boolean;
  error: string | null;
}

export function isExternalHttpUrl(value: string): boolean {
  return /^https?:\/\//i.test(value.trim());
}

/**
 * Resolves a single private Supabase Storage path into a short-lived signed URL.
 * External http(s) URLs are returned as-is. Never exposes private paths directly
 * to media elements when signed URL creation fails.
 */
export function useSignedMediaUrl(
  pathOrUrl: string | null | undefined,
  bucket: StorageBucketName = PRIVATE_STORAGE_BUCKETS.exerciseMedia,
  expiresInSeconds = 900
): SignedMediaState {
  const normalized = pathOrUrl?.trim() || '';
  const [state, setState] = useState<SignedMediaState>(() => {
    if (!normalized) return { url: null, loading: false, error: null };
    if (isExternalHttpUrl(normalized)) return { url: normalized, loading: false, error: null };
    return { url: null, loading: true, error: null };
  });

  useEffect(() => {
    if (!normalized) {
      setState({ url: null, loading: false, error: null });
      return;
    }
    if (isExternalHttpUrl(normalized)) {
      setState({ url: normalized, loading: false, error: null });
      return;
    }

    let active = true;
    setState({ url: null, loading: true, error: null });

    createSignedMediaUrl(bucket, normalized, expiresInSeconds).then((res) => {
      if (!active) return;
      if (res.error || !res.data) {
        setState({
          url: null,
          loading: false,
          error: res.error || 'Impossible de générer le lien temporaire du média.',
        });
        return;
      }
      setState({ url: res.data, loading: false, error: null });
    });

    return () => {
      active = false;
    };
  }, [normalized, bucket, expiresInSeconds]);

  return state;
}

/**
 * Resolves a list of private Supabase Storage paths into a keyed map of signed states.
 */
export function useSignedMediaMap(
  paths: string[],
  bucket: StorageBucketName = PRIVATE_STORAGE_BUCKETS.exerciseMedia,
  expiresInSeconds = 900
): Record<string, SignedMediaState> {
  const key = Array.from(new Set(paths.map((p) => p.trim()).filter(Boolean))).sort().join('|');
  const [map, setMap] = useState<Record<string, SignedMediaState>>({});

  useEffect(() => {
    const uniquePaths = key ? key.split('|') : [];
    if (uniquePaths.length === 0) {
      setMap({});
      return;
    }

    let active = true;
    const initial: Record<string, SignedMediaState> = {};
    const toSign: string[] = [];

    for (const path of uniquePaths) {
      if (isExternalHttpUrl(path)) {
        initial[path] = { url: path, loading: false, error: null };
      } else {
        initial[path] = { url: null, loading: true, error: null };
        toSign.push(path);
      }
    }
    setMap(initial);

    if (toSign.length === 0) return;

    Promise.all(
      toSign.map(async (path) => {
        const res = await createSignedMediaUrl(bucket, path, expiresInSeconds);
        return { path, res };
      })
    ).then((results) => {
      if (!active) return;
      setMap((prev) => {
        const next = { ...prev };
        for (const { path, res } of results) {
          if (res.error || !res.data) {
            next[path] = {
              url: null,
              loading: false,
              error: res.error || 'Impossible de générer le lien temporaire du média.',
            };
          } else {
            next[path] = { url: res.data, loading: false, error: null };
          }
        }
        return next;
      });
    });

    return () => {
      active = false;
    };
  }, [key, bucket, expiresInSeconds]);

  return map;
}
