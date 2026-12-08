import type { ApiErrorBody, QueryParams } from '../../types';

/** Thin JSON fetch wrapper that turns API error bodies into thrown Errors. */
export class ApiClient {
  constructor(private readonly baseUrl = '/api') {}

  async get<T>(path: string, params: QueryParams = {}): Promise<T> {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) if (value) query.set(key, value);
    const search = query.toString();
    const response = await fetch(`${this.baseUrl}${path}${search ? `?${search}` : ''}`);
    const body = (await response.json().catch(() => null)) as T | ApiErrorBody | null;
    if (!response.ok) throw new Error((body as ApiErrorBody | null)?.error ?? `Request failed (${response.status})`);
    return body as T;
  }
}
