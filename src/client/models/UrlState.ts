import type { UrlParams } from '../../types';

/** Reads and writes view state in the query string without adding history entries. */
export class UrlState {
  read(): UrlParams {
    const params = new URLSearchParams(window.location.search);
    return {
      repo: params.get('repo') ?? '',
      base: params.get('base') ?? '',
      head: params.get('head') ?? '',
      tab: params.get('tab') === 'files' ? 'files' : 'commits',
      commit: params.get('commit'),
    };
  }

  write({ repo, base, head, tab, commit }: UrlParams): void {
    const params = new URLSearchParams();
    if (repo) params.set('repo', repo);
    if (base) params.set('base', base);
    if (head) params.set('head', head);
    params.set('tab', tab);
    if (commit) params.set('commit', commit);
    window.history.replaceState(null, '', `?${params.toString()}`);
  }
}
