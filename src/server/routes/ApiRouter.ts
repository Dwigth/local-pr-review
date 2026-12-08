import { Router } from 'express';
import type { PullRequestController } from '../controllers/PullRequestController';

/** Maps API endpoints to controller actions. */
export class ApiRouter {
  static create(controller: PullRequestController): Router {
    const router = Router();
    router.get('/repository', controller.overview);
    router.get('/pull/summary', controller.summary);
    router.get('/pull/files', controller.files);
    router.get('/commits/:sha', controller.commit);
    router.use((_req, res) => {
      res.status(404).json({ error: 'Endpoint not found' });
    });
    return router;
  }
}
