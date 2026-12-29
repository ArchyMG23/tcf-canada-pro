export interface DeviceDescriptor {
  fingerprint: string;
  label: string;
  userAgent: string;
}

/**
 * Computes a deterministic browser descriptor passed to the existing Supabase
 * `register_device` server function after login.
 * NOTE: This helper does NOT enforce the 2-device limit on the client; enforcement
 * happens strictly server-side inside Supabase PostgreSQL.
 */
export async function buildDeviceDescriptor(): Promise<DeviceDescriptor> {
  const nav = typeof navigator !== 'undefined' ? navigator : null;
  const scr = typeof screen !== 'undefined' ? screen : null;

  const userAgent = nav?.userAgent || 'unknown-agent';
  const platform = nav?.platform || 'unknown-platform';
  const language = nav?.language || 'unknown-lang';
  const timezone =
    typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC' : 'UTC';
  const screenSignature = scr ? `${scr.width}x${scr.height}x${scr.colorDepth}` : 'unknown-screen';

  const rawSource = [platform, language, timezone, screenSignature, userAgent].join('|');
  const fingerprint = await hashString(rawSource);
  const label = summarizeDeviceLabel(userAgent, platform);

  return { fingerprint, label, userAgent };
}

function summarizeDeviceLabel(userAgent: string, platform: string): string {
  let browser = 'Browser';
  if (/Edg\//.test(userAgent)) browser = 'Edge';
  else if (/Chrome\//.test(userAgent)) browser = 'Chrome';
  else if (/Firefox\//.test(userAgent)) browser = 'Firefox';
  else if (/Safari\//.test(userAgent)) browser = 'Safari';

  let os = platform;
  if (/Windows/i.test(userAgent)) os = 'Windows';
  else if (/Mac OS X|Macintosh/i.test(userAgent)) os = 'macOS';
  else if (/Android/i.test(userAgent)) os = 'Android';
  else if (/iPhone|iPad|iPod/i.test(userAgent)) os = 'iOS';
  else if (/Linux/i.test(userAgent)) os = 'Linux';

  return `${browser} · ${os}`;
}

async function hashString(input: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(input);
    const buffer = await crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(buffer))
      .map((byte) => byte.toString(16).padStart(2, '0'))
      .join('')
      .slice(0, 32);
  }
  let hash = 0;
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash << 5) - hash + input.charCodeAt(i);
    hash |= 0;
  }
  return `dev-${Math.abs(hash).toString(16)}`;
}
