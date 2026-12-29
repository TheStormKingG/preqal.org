import React from 'react';
import { isMissingFileError, reloadForNewRelease } from '../lib/staleBuild';

/* If a page still cannot load (the automatic reload already tried, or the
   connection dropped), show a plain message with a reload button rather than
   a blank screen. */
type State = { failed: boolean };

export default class PageLoadBoundary extends React.Component<{ children: React.ReactNode; resetKey?: string }, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    if (isMissingFileError(error)) reloadForNewRelease();
  }

  componentDidUpdate(prev: { resetKey?: string }) {
    // A new address clears the message, so the reader can try another page.
    if (this.state.failed && prev.resetKey !== this.props.resetKey) this.setState({ failed: false });
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-6 text-center">
        <p className="text-lg font-bold text-slate-900">This page did not load.</p>
        <p className="max-w-sm text-slate-500">The site was just updated, or the connection dropped. Reloading usually fixes it.</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="rounded-xl px-6 py-3 font-bold text-slate-900 hover:brightness-105"
          style={{
            background: 'linear-gradient(135deg, #f59e0b, #d97706)',
            boxShadow: '6px 6px 12px #a3b1c6, -6px -6px 12px #ffffff',
          }}
        >
          Reload the page
        </button>
      </div>
    );
  }
}
