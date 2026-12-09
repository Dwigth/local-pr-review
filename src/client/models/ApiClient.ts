import type { ApiErrorBody, QueryParams } from '../../types';

/** Thin JSON fetch wrapper that turns API error bodies into thrown Errors. */
export class ApiClient {
  constructor(private readonly baseUrl = '/api') {}

  get<T>(path: string, params: QueryParams = {}): Promise<T> {
    return this.request<T>('GET', path, params);
  }

  put<T>(path: string, params: QueryParams, body: unknown): Promise<T> {
    return this.request<T>('PUT', path, params, body);
  }

  private async request<T>(method: string, path: string, params: QueryParams, body?: unknown): Promise<T> {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) if (value) query.set(key, value);
    const search = query.toString();
    const response = await fetch(`${this.baseUrl}${path}${search ? `?${search}` : ''}`, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const payload = (await response.json().catch(() => null)) as T | ApiErrorBody | null;
    if (!response.ok) throw new Error((payload as ApiErrorBody | null)?.error ?? `Request failed (${response.status})`);
    return payload as T;
  }
}
