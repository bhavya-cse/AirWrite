export interface AppEnv {
  readonly apiBaseUrl: string;
}

function normalizeBaseUrl(raw: string | undefined): string {
  const candidate = (raw ?? '/api/v1').trim();
  if (!candidate) {
    return '/api/v1';
  }
  if (candidate.startsWith('/') || candidate.startsWith('http://') || candidate.startsWith('https://')) {
    return candidate.endsWith('/') ? candidate.slice(0, -1) : candidate;
  }
  throw new Error(
    `Invalid VITE_API_BASE_URL "${candidate}". Expected a relative path starting with "/" or an http(s) URL.`,
  );
}

export function getEnv(): AppEnv {
  return {
    apiBaseUrl: normalizeBaseUrl(import.meta.env.VITE_API_BASE_URL),
  };
}
