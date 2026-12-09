import { useEffect, useState } from 'react';
import { ContextController } from './controllers/ContextController';
import { DiffViewController } from './controllers/DiffViewController';
import { PullRequestController } from './controllers/PullRequestController';
import { useStore } from './controllers/useStore';
import { BrowserStorage } from './models/BrowserStorage';
import { ContextApi } from './models/ContextApi';
import { PullRequestApi } from './models/PullRequestApi';
import { UrlState } from './models/UrlState';
import { ErrorBanner, LoadingState } from './views/common/Feedback';
import { AppHeader } from './views/layout/AppHeader';
import { PullRequestPage } from './views/pull-request/PullRequestPage';

/** Composition root: creates controllers once and hands them to the views. */
export function App() {
  const [controllers] = useState(() => ({
    pullRequest: new PullRequestController(new PullRequestApi(), new UrlState()),
    diffView: new DiffViewController(new BrowserStorage()),
    contexts: new ContextController(new ContextApi()),
  }));
  const state = useStore(controllers.pullRequest);

  useEffect(() => {
    void controllers.pullRequest.initialize();
  }, [controllers]);

  return (
    <>
      <AppHeader controller={controllers.pullRequest} state={state} />
      <main className="application-main">
        {state.error && (
          <div className="container-xl px-3">
            <ErrorBanner message={state.error} />
          </div>
        )}
        {state.repositoryStatus === 'loading' && <LoadingState label="Opening repository…" />}
        {state.repositoryStatus === 'ready' && (
          <PullRequestPage controller={controllers.pullRequest} state={state} diffView={controllers.diffView} contexts={controllers.contexts} />
        )}
      </main>
    </>
  );
}
