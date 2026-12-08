import { resolve } from 'node:path';
import { GitRepository } from './GitRepository';

/** Caches opened repositories by absolute path; failed opens are evicted so they can be retried. */
export class RepositoryRegistry {
  private readonly cache = new Map<string, Promise<GitRepository>>();

  constructor(private readonly defaultPath: string) {}

  get(path?: string): Promise<GitRepository> {
    const target = resolve(path?.trim() || this.defaultPath);
    const cached = this.cache.get(target);
    if (cached) return cached;
    const opening = GitRepository.open(target);
    this.cache.set(target, opening);
    opening.catch(() => this.cache.delete(target));
    return opening;
  }
}
