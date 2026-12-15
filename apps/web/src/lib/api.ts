/**
 * Browser API client. All requests go to the same origin (/api/v1 is proxied to Django),
 * carry cookies, and send the CSRF token on unsafe methods.
 */
export class ApiError extends Error {
  status: number;
  code: string;
  fields?: Record<string, unknown>;
  details?: string[];
  data: Record<string, unknown>;

  constructor(status: number, body: { error?: { code?: string; message?: string; fields?: Record<string, unknown>; details?: string[] } & Record<string, unknown> }) {
    super(body?.error?.message || `Request failed (${status})`);
    this.status = status;
    this.code = body?.error?.code || 'error';
    this.fields = body?.error?.fields;
    this.details = body?.error?.details;
    this.data = body?.error ?? {};
  }
}

let csrfPromise: Promise<string> | null = null;

function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.split('; ').find((c) => c.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.split('=')[1] ?? '') : null;
}

export async function ensureCsrf(force = false): Promise<string> {
  const existing = readCookie('csrftoken');
  if (existing && !force) return existing;
  if (!csrfPromise || force) {
    csrfPromise = fetch('/api/v1/auth/csrf/', { credentials: 'include', cache: 'no-store' })
      .then((r) => r.json())
      .then((d: { csrfToken: string }) => readCookie('csrftoken') || d.csrfToken)
      .finally(() => {
        csrfPromise = null;
      });
  }
  return csrfPromise;
}

type Body = Record<string, unknown> | unknown[] | FormData | undefined;

export async function api<T = unknown>(path: string, options: { method?: string; body?: Body; signal?: AbortSignal; retryCsrf?: boolean } = {}): Promise<T> {
  const method = (options.method || 'GET').toUpperCase();
  const headers: Record<string, string> = { Accept: 'application/json' };
  let body: BodyInit | undefined;
  if (options.body instanceof FormData) body = options.body;
  else if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(options.body);
  }
  if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) headers['X-CSRFToken'] = await ensureCsrf();
  const res = await fetch(`/api/v1${path}`, { method, headers, body, credentials: 'include', cache: 'no-store', signal: options.signal });
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  const data = text ? (JSON.parse(text) as unknown) : null;
  if (!res.ok) {
    const err = new ApiError(res.status, (data ?? {}) as ConstructorParameters<typeof ApiError>[1]);
    if (res.status === 403 && err.message.includes('CSRF') && options.retryCsrf !== false) {
      await ensureCsrf(true);
      return api<T>(path, { ...options, retryCsrf: false });
    }
    throw err;
  }
  return data as T;
}

/** Multipart upload with progress (fetch has no upload progress events). */
export function uploadWithProgress<T>(path: string, form: FormData, onProgress: (fraction: number) => void, signal?: AbortSignal): Promise<T> {
  return ensureCsrf().then(
    (token) =>
      new Promise<T>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('POST', `/api/v1${path}`);
        xhr.withCredentials = true;
        xhr.setRequestHeader('X-CSRFToken', token);
        xhr.setRequestHeader('Accept', 'application/json');
        xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
        xhr.onload = () => {
          let data: unknown = null;
          try {
            data = xhr.responseText ? JSON.parse(xhr.responseText) : null;
          } catch {
            data = null;
          }
          if (xhr.status >= 200 && xhr.status < 300) resolve(data as T);
          else reject(new ApiError(xhr.status, (data ?? {}) as ConstructorParameters<typeof ApiError>[1]));
        };
        xhr.onerror = () => reject(new ApiError(0, { error: { code: 'network', message: 'Network error. Check your connection and retry.' } }));
        xhr.onabort = () => reject(new ApiError(0, { error: { code: 'aborted', message: 'Upload cancelled' } }));
        signal?.addEventListener('abort', () => xhr.abort());
        xhr.send(form);
      }),
  );
}

export function errorMessage(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.details?.length) return `${err.message}: ${err.details.join('; ')}`;
    return err.message;
  }
  if (err instanceof Error) return err.message;
  return 'Something went wrong';
}
