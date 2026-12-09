import type { Request, Response } from 'express';
import { HttpError } from '../errors/HttpError';
import type { RepositoryRegistry } from '../models/RepositoryRegistry';

/** HTTP controller for review contexts of a compare branch. */
export class ContextController {
  constructor(private readonly repositories: RepositoryRegistry) {}

  list = async (req: Request, res: Response): Promise<void> => {
    const { repository, head } = await this.target(req);
    res.json(await (await repository.getContextStore()).read(head));
  };

  replace = async (req: Request, res: Response): Promise<void> => {
    const { repository, head } = await this.target(req);
    res.json(await (await repository.getContextStore()).write(head, req.body));
  };

  /** The head must be an existing ref: contexts describe the work of that branch. */
  private async target(req: Request) {
    const repo = typeof req.query.repo === 'string' && req.query.repo.trim() ? req.query.repo : undefined;
    const head = typeof req.query.head === 'string' ? req.query.head.trim() : '';
    if (!head) throw HttpError.badRequest('Missing query parameter: head');
    const repository = await this.repositories.get(repo);
    await repository.resolveRef(head);
    return { repository, head };
  }
}
