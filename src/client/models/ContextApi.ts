import type { ContextsResponse, ContextsUpdate } from '../../types';
import { ApiClient } from './ApiClient';

/** Typed access to the review contexts of a compare branch. */
export class ContextApi {
  constructor(private readonly client = new ApiClient()) {}

  list(repo: string, head: string): Promise<ContextsResponse> {
    return this.client.get('/pull/contexts', { repo, head });
  }

  replace(repo: string, head: string, update: ContextsUpdate): Promise<ContextsResponse> {
    return this.client.put('/pull/contexts', { repo, head }, update);
  }
}
