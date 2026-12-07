import type { ReactNode } from 'react';
import { NeptliumMark, NeptliumWordmark } from './NeptliumMark';
import { TrustFooter } from './TrustFooter';

export function WealthLockup() {
  return (
    <span className="wx-brand" aria-label="Neptlium Wealth" role="img">
      <NeptliumMark size={22} tone="teal" decorative />
      <NeptliumWordmark width={92} decorative />
      <span className="wx-brand-product" aria-hidden="true">
        Wealth
      </span>
    </span>
  );
}

export interface EntryFrameProps {
  /** Product context shown beside the task on wide screens. */
  readonly context: ReactNode;
  /** Optional header action, for example sign out during setup. */
  readonly action?: ReactNode;
  readonly children: ReactNode;
}

/**
 * Shared Wealth entry composition for authentication and account setup.
 * Wide screens pair a product context plane with the task; narrow screens
 * lead with the task under a compact header.
 */
export function EntryFrame({ context, action, children }: EntryFrameProps) {
  return (
    <div className="nxs-capital neptlium-environment wx-entry text-text-primary">
      <aside className="wx-entry-context" aria-label="About Neptlium Wealth">
        <WealthLockup />
        <div className="wx-entry-context-body">{context}</div>
        <TrustFooter />
      </aside>
      <div className="wx-entry-stage">
        <header className={action ? 'wx-entry-header' : 'wx-entry-header is-empty'}>
          <WealthLockup />
          {action ? <div className="wx-entry-action">{action}</div> : null}
        </header>
        <main id="entry-main" className="wx-entry-main">
          <div className="wx-entry-column">{children}</div>
        </main>
        <footer className="wx-entry-footer">
          <TrustFooter />
        </footer>
      </div>
    </div>
  );
}
