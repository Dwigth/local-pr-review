import express, { Router } from 'express';
import type { ContextController } from '../controllers/ContextController';
import type { PullRequestController } from '../controllers/PullRequestController';

/** Maps API endpoints to controller actions. */
export class ApiRouter {
  static create(controller: PullRequestController, contexts: ContextController): Router {
    const router = Router();
    router.use(express.json({ limit: '2mb' }));
    router.get('/repository', controller.overview);
    router.get('/pull/summary', controller.summary);
    router.get('/pull/files', controller.files);
    router.get('/commits/:sha', controller.commit);
    router.get('/pull/contexts', contexts.list);
    router.put('/pull/contexts', contexts.replace);
    router.use((_req, res) => {
      res.status(404).json({ error: 'Endpoint not found' });
    });
    return router;
  }
}
