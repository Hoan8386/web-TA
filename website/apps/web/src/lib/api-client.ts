import type { ApiErrorResponse, ApiResponse, ErrorCode } from '@vocab/shared';

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: ErrorCode;
  readonly details?: unknown;

  constructor(
    status: number,
    code: ErrorCode,
    message: string,
    details?: unknown,
  ) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export interface ApiAuthAdapter {
  getAccessToken: () => string | null | undefined;
  setAccessToken: (token: string | null) => void;
  onUnauthorized?: () => void;
}

const DEFAULT_API_BASE_URL = 'http://localhost:4000/api/v1';

let authAdapter: ApiAuthAdapter = {
  getAccessToken: () => null,
  setAccessToken: () => undefined,
  onUnauthorized: undefined,
};

let refreshPromise: Promise<string | null> | null = null;

export function configureApiAuth(adapter: Partial<ApiAuthAdapter>): void {
  authAdapter = {
    getAccessToken: adapter.getAccessToken ?? authAdapter.getAccessToken,
    setAccessToken: adapter.setAccessToken ?? authAdapter.setAccessToken,
    onUnauthorized: adapter.onUnauthorized ?? authAdapter.onUnauthorized,
  };
}

export function resetApiAuth(): void {
  authAdapter = {
    getAccessToken: () => null,
    setAccessToken: () => undefined,
    onUnauthorized: undefined,
  };
  refreshPromise = null;
}

export function getApiBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_API_URL?.trim();
  return (configured || DEFAULT_API_BASE_URL).replace(/\/+$/, '');
}

export function resolveApiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) {
    return path;
  }
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${getApiBaseUrl()}${normalizedPath}`;
}

export interface ApiRequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  skipAuthRefresh?: boolean;
  _retried?: boolean;
}

function isRefreshEndpoint(path: string): boolean {
  return /\/auth\/refresh(?:\?|$)/i.test(path);
}

async function parseJsonSafe(response: Response): Promise<unknown> {
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    const text = await response.text().catch(() => '');
    return text || null;
  }
  return response.json().catch(() => null);
}

function extractError(status: number, payload: unknown): ApiClientError {
  if (
    typeof payload === 'object' &&
    payload !== null &&
    'success' in payload &&
    (payload as ApiErrorResponse).success === false &&
    'error' in payload
  ) {
    const err = (payload as ApiErrorResponse).error;
    return new ApiClientError(
      status,
      err.code || 'INTERNAL_ERROR',
      err.message || 'Yêu cầu thất bại',
      err.details,
    );
  }

  const fallbackCode: ErrorCode =
    status === 401
      ? 'UNAUTHORIZED'
      : status === 403
        ? 'FORBIDDEN'
        : status === 404
          ? 'NOT_FOUND'
          : status >= 500
            ? 'INTERNAL_ERROR'
            : 'BAD_REQUEST';

  return new ApiClientError(status, fallbackCode, `HTTP ${status}`);
}

async function refreshAccessTokenSingleFlight(): Promise<string | null> {
  if (refreshPromise) {
    return refreshPromise;
  }

  refreshPromise = (async () => {
    try {
      const response = await fetch(resolveApiUrl('/auth/refresh'), {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        authAdapter.setAccessToken(null);
        return null;
      }

      const payload = (await parseJsonSafe(response)) as
        | ApiResponse<{ accessToken?: string }>
        | { accessToken?: string }
        | null;

      const nextToken =
        payload && typeof payload === 'object' && 'data' in payload
          ? payload.data?.accessToken ?? null
          : payload && typeof payload === 'object' && 'accessToken' in payload
            ? payload.accessToken ?? null
            : null;

      if (!nextToken) {
        authAdapter.setAccessToken(null);
        return null;
      }

      authAdapter.setAccessToken(nextToken);
      return nextToken;
    } catch {
      authAdapter.setAccessToken(null);
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

async function requestEnvelope<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<ApiResponse<T>> {
  const {
    body,
    headers: customHeaders,
    skipAuthRefresh = false,
    _retried = false,
    ...restInit
  } = options;

  const headers = new Headers(customHeaders);
  const isFormData =
    typeof FormData !== 'undefined' && body instanceof FormData;

  if (!isFormData && body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const accessToken = authAdapter.getAccessToken();
  if (accessToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${accessToken}`);
  }

  const response = await fetch(resolveApiUrl(path), {
    ...restInit,
    credentials: 'include',
    headers,
    body:
      body === undefined
        ? undefined
        : isFormData
          ? (body as FormData)
          : JSON.stringify(body),
  });

  if (
    response.status === 401 &&
    !skipAuthRefresh &&
    !_retried &&
    !isRefreshEndpoint(path)
  ) {
    const newToken = await refreshAccessTokenSingleFlight();
    if (newToken) {
      const retryHeaders = new Headers(customHeaders);
      retryHeaders.set('Authorization', `Bearer ${newToken}`);
      return requestEnvelope<T>(path, {
        ...options,
        headers: retryHeaders,
        _retried: true,
      });
    }

    authAdapter.onUnauthorized?.();
    const errorPayload = await parseJsonSafe(response);
    throw extractError(response.status, errorPayload);
  }

  const payload = await parseJsonSafe(response);

  if (!response.ok) {
    if (response.status === 401 && (_retried || isRefreshEndpoint(path))) {
      authAdapter.setAccessToken(null);
      authAdapter.onUnauthorized?.();
    }
    throw extractError(response.status, payload);
  }

  if (
    typeof payload === 'object' &&
    payload !== null &&
    'success' in payload &&
    (payload as ApiResponse<T>).success === true
  ) {
    return payload as ApiResponse<T>;
  }

  return {
    success: true,
    data: payload as T,
  };
}

export const apiClient = {
  requestEnvelope,

  async request<T>(path: string, options?: ApiRequestOptions): Promise<T> {
    const envelope = await requestEnvelope<T>(path, options);
    return envelope.data;
  },

  get<T>(path: string, options?: Omit<ApiRequestOptions, 'method' | 'body'>): Promise<T> {
    return this.request<T>(path, { ...options, method: 'GET' });
  },

  getWithMeta<T>(
    path: string,
    options?: Omit<ApiRequestOptions, 'method' | 'body'>,
  ): Promise<ApiResponse<T>> {
    return requestEnvelope<T>(path, { ...options, method: 'GET' });
  },

  post<T>(
    path: string,
    body?: unknown,
    options?: Omit<ApiRequestOptions, 'method' | 'body'>,
  ): Promise<T> {
    return this.request<T>(path, { ...options, method: 'POST', body });
  },

  patch<T>(
    path: string,
    body?: unknown,
    options?: Omit<ApiRequestOptions, 'method' | 'body'>,
  ): Promise<T> {
    return this.request<T>(path, { ...options, method: 'PATCH', body });
  },

  put<T>(
    path: string,
    body?: unknown,
    options?: Omit<ApiRequestOptions, 'method' | 'body'>,
  ): Promise<T> {
    return this.request<T>(path, { ...options, method: 'PUT', body });
  },

  delete<T>(
    path: string,
    options?: Omit<ApiRequestOptions, 'method' | 'body'>,
  ): Promise<T> {
    return this.request<T>(path, { ...options, method: 'DELETE' });
  },
};
