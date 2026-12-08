import type { Request, Response } from 'express';
import type { RepositoryOverview } from '../../types';
import { HttpError } from '../errors/HttpError';
import { PullRequest } from '../models/PullRequest';
import type { RepositoryRegistry } from '../models/RepositoryRegistry';

const SHA_PATTERN = /^[0-9a-f]{4,64}$/i;

/** HTTP controller: validates input, delegates to the git models and renders JSON. */
export class PullRequestController {
  constructor(private readonly repositories: RepositoryRegistry) {}

  overview = async (req: Request, res: Response): Promise<void> => {
    const repository = await this.repositories.get(this.optionalQuery(req, 'repo'));
    const body: RepositoryOverview = { repository: repository.info, branches: await repository.getBranches() };
    res.json(body);
  };

  summary = async (req: Request, res: Response): Promise<void> => {
    const pullRequest = await this.openPullRequest(req);
    res.json(await pullRequest.getSummary());
  };

  files = async (req: Request, res: Response): Promise<void> => {
    const pullRequest = await this.openPullRequest(req);
    res.json(await pullRequest.getDiff());
  };

  commit = async (req: Request, res: Response): Promise<void> => {
    const sha = String(req.params.sha ?? '');
    if (!SHA_PATTERN.test(sha)) throw HttpError.badRequest(`Invalid commit SHA: ${sha}`);
    const repository = await this.repositories.get(this.optionalQuery(req, 'repo'));
    res.json(await repository.getCommitDiff(sha));
  };

  private async openPullRequest(req: Request): Promise<PullRequest> {
    const repository = await this.repositories.get(this.optionalQuery(req, 'repo'));
    return PullRequest.open(repository, this.requiredQuery(req, 'base'), this.requiredQuery(req, 'head'));
  }

  private optionalQuery(req: Request, name: string): string | undefined {
    const value = req.query[name];
    return typeof value === 'string' && value.trim() ? value : undefined;
  }

  private requiredQuery(req: Request, name: string): string {
    const value = this.optionalQuery(req, name);
    if (!value) throw HttpError.badRequest(`Missing query parameter: ${name}`);
    return value;
  }
}
