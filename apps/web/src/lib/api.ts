import { getEnv } from './env';

export type ModelReadiness = 'not_loaded';

export interface HealthResponse {
  readonly status: 'ok';
  readonly service: string;
  readonly version: string;
  readonly environment: 'development' | 'test' | 'production';
  readonly timestamp: string;
  readonly database: 'not_configured';
  readonly models: Readonly<Record<string, ModelReadiness>>;
}

interface ErrorEnvelope {
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
  };
}

export class ApiError extends Error {
  readonly code: string;
  readonly status: number | null;
  readonly kind: 'offline' | 'http' | 'invalid_response';

  constructor(
    message: string,
    options: {
      code: string;
      status: number | null;
      kind: 'offline' | 'http' | 'invalid_response';
    },
  ) {
    super(message);
    this.name = 'ApiError';
    this.code = options.code;
    this.status = options.status;
    this.kind = options.kind;
  }
}

function isHealthResponse(value: unknown): value is HealthResponse {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const record = value as Record<string, unknown>;
  return (
    record['status'] === 'ok' &&
    typeof record['service'] === 'string' &&
    typeof record['version'] === 'string' &&
    (record['environment'] === 'development' ||
      record['environment'] === 'test' ||
      record['environment'] === 'production') &&
    typeof record['timestamp'] === 'string' &&
    record['database'] === 'not_configured' &&
    typeof record['models'] === 'object' &&
    record['models'] !== null
  );
}

export async function fetchApiHealth(signal?: AbortSignal): Promise<HealthResponse> {
  const { apiBaseUrl } = getEnv();
  const url = `${apiBaseUrl}/health`;

  let response: Response;
  try {
    response = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      ...(signal ? { signal } : {}),
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw error;
    }
    throw new ApiError(
      'Unable to reach the AirWrite API. Ensure the backend server is running locally.',
      { code: 'network_offline', status: null, kind: 'offline' },
    );
  }

  if (!response.ok) {
    let message = `API responded with status ${String(response.status)}.`;
    let code = `http_${String(response.status)}`;
    try {
      const parsed = (await response.json()) as ErrorEnvelope;
      if (parsed.error?.message) {
        message = parsed.error.message;
      }
      if (parsed.error?.code) {
        code = parsed.error.code;
      }
    } catch {
      // Response body was not JSON; keep the status message.
    }
    throw new ApiError(message, { code, status: response.status, kind: 'http' });
  }

  let data: unknown;
  try {
    data = await response.json();
  } catch {
    throw new ApiError('The API returned a non-JSON response.', {
      code: 'invalid_json',
      status: response.status,
      kind: 'invalid_response',
    });
  }

  if (!isHealthResponse(data)) {
    throw new ApiError('The API health response did not match the expected schema.', {
      code: 'invalid_schema',
      status: response.status,
      kind: 'invalid_response',
    });
  }

  return data;
}
