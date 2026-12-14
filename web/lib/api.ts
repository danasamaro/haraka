export class ApiError extends Error {
  constructor(public status: number, public code: string | undefined, message: string, public details?: string[]) { super(message); }
}
/** Same-origin call. The X-Requested-With header is what the API's CSRF check expects on every non-GET request. */
export async function api<T = any>(path: string, opts: { method?: string; body?: unknown; form?: FormData } = {}): Promise<T> {
  const method = opts.method ?? (opts.body || opts.form ? 'POST' : 'GET');
  const headers: Record<string, string> = {};
  if (method !== 'GET') headers['X-Requested-With'] = 'haraka';
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch('/api' + path, { method, headers, credentials: 'same-origin', body: opts.form ?? (opts.body !== undefined ? JSON.stringify(opts.body) : undefined) });
  const text = await res.text();
  let data: any = null; try { data = text ? JSON.parse(text) : null; } catch { /* non-JSON */ }
  if (!res.ok) throw new ApiError(res.status, data?.code, data?.error || res.statusText, data?.details);
  return data as T;
}
