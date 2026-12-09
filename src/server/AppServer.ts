import { existsSync } from 'node:fs';
import { join } from 'node:path';
import express, { type ErrorRequestHandler } from 'express';
import type { ApiErrorBody, ServerOptions } from '../types';
import { ContextController } from './controllers/ContextController';
import { PullRequestController } from './controllers/PullRequestController';
import { HttpError } from './errors/HttpError';
import { RepositoryRegistry } from './models/RepositoryRegistry';
import { ApiRouter } from './routes/ApiRouter';

/** Wires the API, the built client (if present) and error handling into one Express app. */
export class AppServer {
  private readonly app = express();

  constructor(private readonly options: ServerOptions) {
    const repositories = new RepositoryRegistry(options.defaultRepoPath);
    this.app.disable('x-powered-by');
    this.app.use('/api', ApiRouter.create(new PullRequestController(repositories), new ContextController(repositories)));
    this.serveClient();
    this.app.use(this.handleError);
  }

  /** The Express app, for mounting in tests without opening the configured port. */
  get handler(): express.Express {
    return this.app;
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
    const status = error instanceof HttpError ? error.status : AppServer.clientErrorStatus(error);
    const body: ApiErrorBody = { error: error instanceof Error ? error.message : 'Unexpected error' };
    if (status === 500) console.error(error);
    res.status(status).json(body);
  };

  /** body-parser errors (malformed JSON, payload too large) carry a 4xx status and a safe message. */
  private static clientErrorStatus(error: unknown): number {
    const status = (error as { status?: unknown } | null)?.status;
    return typeof status === 'number' && status >= 400 && status < 500 ? status : 500;
  }
}
