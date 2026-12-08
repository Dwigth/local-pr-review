import { existsSync } from 'node:fs';
import { join } from 'node:path';
import express, { type ErrorRequestHandler } from 'express';
import type { ApiErrorBody, ServerOptions } from '../types';
import { PullRequestController } from './controllers/PullRequestController';
import { HttpError } from './errors/HttpError';
import { RepositoryRegistry } from './models/RepositoryRegistry';
import { ApiRouter } from './routes/ApiRouter';

/** Wires the API, the built client (if present) and error handling into one Express app. */
export class AppServer {
  private readonly app = express();

  constructor(private readonly options: ServerOptions) {
    const controller = new PullRequestController(new RepositoryRegistry(options.defaultRepoPath));
    this.app.disable('x-powered-by');
    this.app.use('/api', ApiRouter.create(controller));
    this.serveClient();
    this.app.use(this.handleError);
  }

  start(): void {
    const { host, port, defaultRepoPath } = this.options;
    this.app.listen(port, host, () => {
      console.log(`Local PR Review API on http://${host}:${port} (repo: ${defaultRepoPath})`);
    });
  }

  private serveClient(): void {
    const dist = this.options.clientDistPath;
    if (!existsSync(join(dist, 'index.html'))) return;
    this.app.use(express.static(dist));
    this.app.get('/{*path}', (_req, res) => res.sendFile(join(dist, 'index.html')));
  }

  private readonly handleError: ErrorRequestHandler = (error: unknown, _req, res, _next) => {
    const status = error instanceof HttpError ? error.status : 500;
    const body: ApiErrorBody = { error: error instanceof Error ? error.message : 'Unexpected error' };
    if (status === 500) console.error(error);
    res.status(status).json(body);
  };
}
