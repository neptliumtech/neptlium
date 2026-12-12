'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import {
  ArrowDownToLine,
  ArrowRight,
  Bell,
  Clock3,
  CircleDollarSign,
  FileText,
  Landmark,
  Layers3,
  MoveRight,
  ShieldCheck,
  SlidersHorizontal,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { useProductBootstrap } from './ProductBootstrapProvider';
import { FinancialValue, ProductStateBadge, type ProductStateName } from './ProductState';
import type { PortfolioState, ResourceState } from '@/lib/api/client';
import type { CanonicalBalance, FundingCapability } from '@/lib/api/financial';
import { customerStateFromCapability, customerStateFromLifecycle } from './customer-state';
import { capitalBalanceView, type CapitalBalanceView } from './capital-balance';
import {
  SectionHeading,
  TextFigure,
  UnknownFigure,
  WealthFigure,
  WealthPageHeader,
  WealthStrip,
} from './WealthLayout';

function relativeFreshness(value: string) {
  const delta = Date.now() - new Date(value).getTime();
  if (!Number.isFinite(delta) || delta < 0) return 'Updated recently';
  const minutes = Math.floor(delta / 60_000);
  if (minutes < 1) return 'Updated moments ago';
  if (minutes < 60) return `Updated ${minutes}m ago`;
  return `Updated ${Math.floor(minutes / 60)}h ago`;
}

function enabled(capabilities: readonly FundingCapability[] | undefined) {
  return capabilities?.filter((item) => item.state === 'ENABLED') ?? [];
}

function lifecycleState(state: string): ProductStateName {
  const normalized = state.toUpperCase();
  if (normalized === 'RECONCILED') return 'RECONCILED';
  if (normalized === 'SETTLED' || normalized === 'PROVIDER_SETTLED') return 'SETTLED';
  if (normalized === 'RESERVED') return 'RESERVED';
  if (normalized.includes('APPROVAL') || normalized === 'AUTHORIZED') return 'REQUIRES_APPROVAL';
  if (['FAILED', 'RETURNED', 'REVERSED', 'REJECTED', 'EXPIRED', 'DISCREPANCY'].includes(normalized)) return 'ERROR';
  if (['CANCELLED', 'CANCELED'].includes(normalized)) return 'UNAVAILABLE';
  if (['PENDING', 'PROCESSING', 'INSTRUCTIONS_ISSUED', 'AWAITING_TRANSFER', 'OBSERVED', 'CONFIRMING', 'REVIEW', 'EXECUTION_PENDING', 'EXECUTING', 'PARTIALLY_EXECUTED', 'RECONCILING'].includes(normalized)) return 'PENDING';
  return 'UNAVAILABLE';
}

/** Joins the footnote sentences that apply; one footnote replaces a badge per figure. */
function footnote(...parts: readonly (string | null | undefined | false)[]) {
  const text = parts.filter(Boolean).join(' ');
  return text || null;
}

function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  readonly eyebrow?: string;
  readonly title: string;
  readonly description: string;
  readonly actions?: ReactNode;
}) {
  return (
    <header className="op-page-header">
      <div>
        {eyebrow ? <p className="op-eyebrow">{eyebrow}</p> : null}
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {actions ? <div className="op-header-actions">{actions}</div> : null}
    </header>
  );
}

function EmptyCanvas({ title, detail }: { readonly title: string; readonly detail: string }) {
  return (
    <div className="op-evidence-canvas">
      <div className="op-evidence-grid" aria-hidden="true" />
      <div className="op-evidence-message">
        <ShieldCheck size={18} aria-hidden="true" />
        <strong>{title}</strong>
        <p>{detail}</p>
      </div>
    </div>
  );
}

function BalanceFigure({
  balance,
  field = 'total_atomic',
  compact = false,
}: {
  readonly balance: CanonicalBalance | undefined;
  readonly field?:
    | 'total_atomic'
    | 'available_atomic'
    | 'reserved_atomic'
    | 'pending_atomic'
    | 'restricted_atomic';
  readonly compact?: boolean;
}) {
  if (!balance) return <span className={compact ? 'op-value-compact' : 'op-value'}>—</span>;
  // Without governed precision an atomic amount cannot be shown truthfully.
  if (balance.decimals === null || balance.decimals === undefined)
    return <span className={compact ? 'op-value-compact' : 'op-value'}>Amount unavailable</span>;
  return (
    <FinancialValue
      valueAtomic={balance[field]}
      asset={balance.asset}
      decimals={balance.decimals}
      className={compact ? 'op-value-compact' : 'op-value'}
    />
  );
}

export function CapitalHeadline({
  view,
  multipleNote,
}: {
  readonly view: CapitalBalanceView;
  readonly multipleNote: string;
}) {
  switch (view.kind) {
    case 'ZERO':
      return (
        <>
          <strong className="tabular-nums">{view.display}</strong>
          <p>Your recorded Capital balance is zero.</p>
        </>
      );
    case 'SINGLE':
      return (
        <>
          <BalanceFigure balance={view.balance} />
          <p>{`${view.balance.asset}${view.balance.network ? ` · ${view.balance.network}` : ''}`}</p>
        </>
      );
    case 'MULTIPLE':
      return (
        <>
          <strong>{view.balances.length} asset positions</strong>
          <p>{multipleNote}</p>
        </>
      );
    case 'NOT_INITIALIZED':
      return (
        <>
          <strong>No balance recorded yet</strong>
          <p>No recorded balance is available for this account yet.</p>
        </>
      );
    default:
      return (
        <>
          <strong>—</strong>
          <p>Your capital balance is temporarily unavailable.</p>
        </>
      );
  }
}

function PrimaryActions() {
  return (
    <>
      <Link className="op-button op-button-primary" href="/dashboard/deposit">
        <ArrowDownToLine size={15} aria-hidden="true" /> Add funds
      </Link>
      <Link className="op-button" href="/dashboard/invest">
        <TrendingUp size={15} aria-hidden="true" /> Invest
      </Link>
      <button className="op-button" aria-label="Transfer, not available yet" title="Transfer is not available yet" disabled><MoveRight size={15} aria-hidden="true" /> Transfer</button>
      <button className="op-button" aria-label="Withdraw, not available yet" title="Withdraw is not available yet" disabled><CircleDollarSign size={15} aria-hidden="true" /> Withdraw</button>
    </>
  );
}

function ActivityRows({ limit }: { readonly limit?: number }) {
  const { snapshot } = useProductBootstrap();
  if (snapshot.activity.state !== 'READY')
    return (
      <div className="op-empty-row">
        <strong>Activity unavailable</strong>
        <span>We could not load your activity right now. Try again later.</span>
      </div>
    );
  const rows = limit ? snapshot.activity.data.data.slice(0, limit) : snapshot.activity.data.data;
  if (!rows.length)
    return (
      <div className="op-empty-row">
        <strong>No transactions yet</strong>
        <span>Recorded transactions will appear here.</span>
      </div>
    );
  return (
    <div className="op-activity-list">
      {rows.map((item) => (
        <div className="op-activity-row" key={item.id}>
          <span className="op-activity-mark" aria-hidden="true" />
          <div className="op-activity-copy">
            <strong>{item.type.replaceAll('_', ' ').toLowerCase()}</strong>
            <span>{item.reference ?? [item.asset, item.network].filter(Boolean).join(' · ')}</span>
          </div>
          <div className="op-activity-amount">
            <strong>{item.amount ? `${item.amount} ${item.asset}` : '—'}</strong>
            <ProductStateBadge state={lifecycleState(item.status)}>
              {customerStateFromLifecycle(item.status).label}
            </ProductStateBadge>
          </div>
          <time dateTime={item.createdAt}>{new Date(item.createdAt).toLocaleString()}</time>
        </div>
      ))}
    </div>
  );
}

function PerformanceHistory({ state }: { readonly state: ResourceState['state'] | undefined }) {
  if (state === 'VALUE')
    return (
      <EmptyCanvas
        title="Chart unavailable"
        detail="Performance history is recorded for this account."
      />
    );
  if (state === 'PENDING')
    return (
      <EmptyCanvas
        title="Performance history pending"
        detail="Verified investment valuations are still pending."
      />
    );
  if (state === 'UNAVAILABLE')
    return (
      <EmptyCanvas
        title="Performance not available yet"
        detail="Performance appears once verified valuations are recorded for this account."
      />
    );
  if (state !== 'EMPTY')
    return (
      <EmptyCanvas
        title="Performance unavailable"
        detail="We could not load your performance history right now."
      />
    );

  return (
    <EmptyCanvas
      title="No performance history yet"
      detail="Recorded investment valuations will appear here when available."
    />
  );
}

export function PositionFigure({
  label,
  view,
  field,
}: {
  readonly label: string;
  readonly view: CapitalBalanceView;
  readonly field: 'available_atomic' | 'reserved_atomic' | 'pending_atomic';
}) {
  return (
    <WealthFigure label={label}>
      {view.kind === 'ZERO' ? (
        <span className="op-value-compact tabular-nums">{view.display}</span>
      ) : view.kind === 'SINGLE' ? (
        <BalanceFigure balance={view.balance} field={field} compact />
      ) : (
        <UnknownFigure label={label} />
      )}
    </WealthFigure>
  );
}

export function positionNote(view: CapitalBalanceView) {
  switch (view.kind) {
    case 'MULTIPLE':
      return 'Each asset is shown separately in Capital.';
    case 'NOT_INITIALIZED':
      return 'Balance figures appear once a balance is recorded.';
    case 'UNAVAILABLE':
      return 'Balances could not be loaded. Try again shortly.';
    default:
      return null;
  }
}

function balanceEstablished(view: CapitalBalanceView) {
  return view.kind === 'ZERO' || view.kind === 'SINGLE' || view.kind === 'MULTIPLE';
}

function greetingName(account: { readonly fullName?: string | null; readonly displayName?: string | null }) {
  const name = account.displayName?.trim() || account.fullName?.trim().split(/\s+/)[0];
  return name && !name.includes('@') ? name : null;
}

export function OverviewExperience() {
  const { snapshot } = useProductBootstrap();
  const balanceView = capitalBalanceView(snapshot.balanceSummary);
  const portfolio = snapshot.portfolio.state === 'READY' ? snapshot.portfolio.data : undefined;
  const notifications = snapshot.notifications.state === 'READY' ? snapshot.notifications.data : [];
  const pendingTransfers =
    snapshot.transfers.state === 'READY'
      ? snapshot.transfers.data.filter(
          (item) =>
            !['RECONCILED', 'SETTLED', 'FAILED', 'CANCELLED', 'CANCELED'].includes(
              item.state.toUpperCase(),
            ),
        )
      : [];
  const unread = notifications.filter((item) => !item.readAt);
  const name = greetingName(snapshot.account);
  const holdings = portfolio?.positions.state;

  return (
    <div className="wx-page">
      <WealthPageHeader
        title={name ? `Welcome back, ${name}` : 'Welcome back'}
        description="Neptlium Wealth · Personal account"
        actions={<PrimaryActions />}
        actionsLabel="Financial actions"
      />

      <WealthStrip
        labelledBy="overview-capital-label"
        primary={
          <>
            <span id="overview-capital-label">Recorded capital</span>
            <CapitalHeadline
              view={balanceView}
              multipleNote="Shown separately because no verified combined valuation is available."
            />
            {balanceView.kind === 'ZERO' || balanceView.kind === 'SINGLE' || balanceView.kind === 'MULTIPLE' ? (
              <small><time dateTime={snapshot.asOf}>{relativeFreshness(snapshot.asOf)}</time></small>
            ) : null}
          </>
        }
        note={footnote(
          positionNote(balanceView),
          'Invested value appears once a verified portfolio valuation exists.',
        )}
      >
        <PositionFigure label="Available" view={balanceView} field="available_atomic" />
        <WealthFigure label="Invested">
          <span className="op-value-compact" aria-label="Invested value not available">—</span>
        </WealthFigure>
        <PositionFigure label="Reserved" view={balanceView} field="reserved_atomic" />
      </WealthStrip>

      <div className="wx-grid">
        <div className="wx-column">
          <section className="op-panel wx-panel">
            <SectionHeading
              label="Portfolio"
              title="Performance"
              action={
                <Link href="/dashboard/portfolio">
                  Portfolio <ArrowRight size={14} aria-hidden="true" />
                </Link>
              }
            />
            <PerformanceHistory state={portfolio?.performance.state} />
          </section>
          <section className="op-panel wx-panel">
            <SectionHeading label="Portfolio" title="Holdings" action={<Link href="/dashboard/portfolio">View holdings <ArrowRight size={14} aria-hidden="true" /></Link>} />
            <div className="op-empty-row">
              <strong>{holdings === 'EMPTY' ? 'No holdings yet' : holdings === 'VALUE' ? 'View recorded holdings' : holdings === 'UNAVAILABLE' ? 'Holdings not available yet' : 'Holdings unavailable'}</strong>
              <span>{holdings === 'EMPTY' ? 'Investments you make will be listed here.' : holdings === 'VALUE' ? 'Your recorded positions are listed in Portfolio.' : holdings === 'UNAVAILABLE' ? 'Holdings appear once verified positions are recorded.' : 'We could not load your holdings right now.'}</span>
            </div>
          </section>
        </div>
        <div className="wx-column">
          {pendingTransfers.length > 0 || unread.length > 0 ? (
            <section className="op-panel wx-panel">
              <SectionHeading label="Next actions" title="Needs your attention" />
              <div className="op-action-list">
                {pendingTransfers.slice(0, 3).map((item) => (
                  <Link key={item.id} href="/dashboard/activity">
                    <Clock3 size={16} aria-hidden="true" />
                    <span>
                      <strong>Review {item.asset} transfer</strong>
                      <small>{customerStateFromLifecycle(item.state).label}</small>
                    </span>
                    <ArrowRight size={15} aria-hidden="true" />
                  </Link>
                ))}
                {unread.length ? (
                  <Link href="/dashboard/notifications">
                    <Bell size={16} aria-hidden="true" />
                    <span>
                      <strong>Review notifications</strong>
                      <small>{unread.length} unread</small>
                    </span>
                    <ArrowRight size={15} aria-hidden="true" />
                  </Link>
                ) : null}
              </div>
            </section>
          ) : null}
          <section className="op-panel wx-panel">
            <SectionHeading
              label="Activity"
              title="Recent activity"
              action={
                <Link href="/dashboard/activity">
                  View all <ArrowRight size={14} aria-hidden="true" />
                </Link>
              }
            />
            <ActivityRows limit={5} />
          </section>
          <nav className="op-panel wx-panel wx-shortcuts" aria-label="Account shortcuts">
            <Link href="/dashboard/documents"><FileText size={16} aria-hidden="true" /><span>Documents</span><ArrowRight size={14} aria-hidden="true" /></Link>
            <Link href="/dashboard/notifications"><Bell size={16} aria-hidden="true" /><span>Notifications</span><ArrowRight size={14} aria-hidden="true" /></Link>
            <Link href="/dashboard/settings/security"><ShieldCheck size={16} aria-hidden="true" /><span>Security</span><ArrowRight size={14} aria-hidden="true" /></Link>
          </nav>
        </div>
      </div>
    </div>
  );
}

export function CapitalExperience() {
  const { snapshot } = useProductBootstrap();
  const balanceView = capitalBalanceView(snapshot.balanceSummary);
  const balance = balanceView.kind === 'SINGLE' ? balanceView.balance : undefined;
  const funding =
    snapshot.fundingCapabilities.state === 'READY' ? snapshot.fundingCapabilities.data : [];
  const activity = snapshot.fundingActivity.state === 'READY' ? snapshot.fundingActivity.data : [];
  const liveFunding = enabled(funding);
  const transferCapabilitiesAvailable = snapshot.transferCapabilities.state === 'READY';
  const liveTransfers = transferCapabilitiesAvailable
    ? enabled(snapshot.transferCapabilities.data)
    : [];
  const total = balance ? BigInt(balance.total_atomic) : 0n;
  const availablePercent =
    balance && total > 0n ? Number((BigInt(balance.available_atomic) * 10_000n) / total) / 100 : 0;
  const reservedPercent =
    balance && total > 0n ? Number((BigInt(balance.reserved_atomic) * 10_000n) / total) / 100 : 0;
  const pendingPercent = Math.max(0, 100 - availablePercent - reservedPercent);

  return (
    <div className="wx-page">
      <WealthPageHeader
        title="Capital"
        description="Add funds, review balances and manage money available to your personal account."
        actions={<PrimaryActions />}
        actionsLabel="Financial actions"
      />
      <WealthStrip
        labelledBy="capital-label"
        primary={
          <>
            <span id="capital-label">Your capital</span>
            <CapitalHeadline view={balanceView} multipleNote="Values remain separated by asset." />
            {balanceEstablished(balanceView) ? (
              <small><time dateTime={snapshot.asOf}>{relativeFreshness(snapshot.asOf)}</time></small>
            ) : null}
          </>
        }
        note={footnote(
          positionNote(balanceView),
          transferCapabilitiesAvailable && liveTransfers.length
            ? 'Transfer and withdrawal options are available from this Capital account.'
            : 'Transfer and withdrawal are not currently available for this account.',
        )}
      >
        <PositionFigure label="Available" view={balanceView} field="available_atomic" />
        <PositionFigure label="Reserved" view={balanceView} field="reserved_atomic" />
        <PositionFigure label="Pending" view={balanceView} field="pending_atomic" />
      </WealthStrip>

      <div className="wx-grid">
        <div className="wx-column">
          {balance && total > 0n ? (
            <section className="op-panel wx-panel">
              <SectionHeading label="State" title="Capital breakdown" />
              <div className="op-capital-breakdown">
                <div className="op-breakdown-bar">
                  <i style={{ width: `${availablePercent}%` }} />
                  <i style={{ width: `${reservedPercent}%` }} />
                  <i style={{ width: `${pendingPercent}%` }} />
                </div>
                <div className="op-breakdown-legend">
                  <span>
                    <i />
                    Available {availablePercent.toFixed(1)}%
                  </span>
                  <span>
                    <i />
                    Reserved {reservedPercent.toFixed(1)}%
                  </span>
                  <span>
                    <i />
                    Pending {pendingPercent.toFixed(1)}%
                  </span>
                </div>
              </div>
            </section>
          ) : null}
          <section className="op-panel wx-panel">
            <SectionHeading
              label="History"
              title="Capital activity"
              action={
                <Link href="/dashboard/activity">
                  View all <ArrowRight size={14} aria-hidden="true" />
                </Link>
              }
            />
            <ActivityRows limit={8} />
          </section>
        </div>
        <div className="wx-column">
          <section className="op-panel wx-panel">
            <SectionHeading
              label="Funding"
              title="Add funds"
              action={
                <Link href="/dashboard/deposit">
                  Funding methods <ArrowRight size={14} aria-hidden="true" />
                </Link>
              }
            />
            <div className="op-row-list">
              {snapshot.fundingCapabilities.state !== 'READY' ? (
                <div className="op-empty-row">
                  <strong>Funding methods unavailable</strong>
                  <span>We could not confirm which funding methods are available right now.</span>
                </div>
              ) : funding.length ? (
                funding.map((item) => {
                  const view = customerStateFromCapability(item.state);
                  return (
                    <div className="op-data-row" key={item.code}>
                      <span>
                        <strong>{item.asset}</strong>
                        <small>{item.network}</small>
                      </span>
                      {/* Without any enabled method the panel footnote states it once. */}
                      {liveFunding.length === 0 ? null : view.state === 'UNAVAILABLE' ? (
                        <span className="wx-state-text">Not available</span>
                      ) : (
                        <ProductStateBadge state={view.state === 'AVAILABLE' ? 'AVAILABLE' : 'RESTRICTED'}>
                          {view.label}
                        </ProductStateBadge>
                      )}
                    </div>
                  );
                })
              ) : (
                <div className="op-empty-row">
                  <strong>No funding methods available</strong>
                  <span>There are no funding methods available for this account right now.</span>
                </div>
              )}
            </div>
            {funding.length > 0 && liveFunding.length === 0 ? (
              <p className="wx-panel-note">None of these funding methods is available for this account right now.</p>
            ) : null}
          </section>
          <section className="op-panel wx-panel">
            <SectionHeading label="Funding" title="Recent funding" />
            <div className="op-row-list">
              {snapshot.fundingActivity.state !== 'READY' ? (
                <div className="op-empty-row">
                  <strong>Funding activity unavailable</strong>
                  <span>We could not load your funding activity right now.</span>
                </div>
              ) : activity.length ? (
                activity.slice(0, 5).map((item) => (
                  <div className="op-data-row" key={item.id}>
                    <span>
                      <strong>
                        {item.asset} · {item.rail}
                      </strong>
                      <small>{new Date(item.updated_at).toLocaleString()}</small>
                    </span>
                    <ProductStateBadge state={lifecycleState(item.state)}>
                      {customerStateFromLifecycle(item.state).label}
                    </ProductStateBadge>
                  </div>
                ))
              ) : (
                <div className="op-empty-row">
                  <strong>No funding activity yet</strong>
                  <span>Your funding activity will appear here.</span>
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

function portfolioNote(portfolio: PortfolioState | undefined) {
  if (!portfolio)
    return 'Portfolio information could not be loaded. Unknown figures are never shown as zero.';
  if (portfolio.value.state === 'EMPTY') return 'You have no recorded investments yet.';
  if (portfolio.value.state === 'UNAVAILABLE')
    return 'Return and positions appear once verified valuations and positions are recorded for this account.';
  return 'Portfolio figures reflect available account records.';
}

export function PortfolioExperience() {
  const { snapshot } = useProductBootstrap();
  const portfolio = snapshot.portfolio.state === 'READY' ? snapshot.portfolio.data : undefined;
  const balanceView = capitalBalanceView(snapshot.balanceSummary);
  // An undefined state means the portfolio could not be loaded; UNAVAILABLE
  // means the API has no verified record yet. They are presented differently.
  const positionState = portfolio?.positions.state;
  const performanceState = portfolio?.performance.state;
  const valueState = portfolio?.value.state;
  return (
    <div className="wx-page">
      <WealthPageHeader
        title="Portfolio"
        description="Holdings, allocation and investment performance for your personal account."
        actions={
          <>
            <Link className="op-button op-button-primary" href="/dashboard/invest">
              Explore investments <ArrowRight size={14} aria-hidden="true" />
            </Link>
            <Link className="op-button" href="/dashboard/activity">
              View activity
            </Link>
          </>
        }
      />
      <nav className="op-section-nav" aria-label="Portfolio sections">
        {['Overview', 'Positions', 'Allocation', 'Performance', 'Income', 'Documents'].map(
          (label) => (
            <a key={label} href={`#${label.toLowerCase()}`}>
              {label}
            </a>
          ),
        )}
      </nav>
      <WealthStrip
        id="overview"
        labelledBy="portfolio-overview-title"
        primary={
          <>
            <span id="portfolio-overview-title">Portfolio value</span>
            <strong>—</strong>
            <p>
              {valueState === 'EMPTY'
                ? 'No investments are recorded for this account.'
                : valueState === 'UNAVAILABLE'
                  ? 'Your portfolio value will appear once investments are recorded.'
                  : 'Your portfolio value is not available to display right now.'}
            </p>
          </>
        }
        note={footnote(
          portfolioNote(portfolio),
          balanceView.kind === 'UNAVAILABLE' ? 'Available capital could not be loaded.' : null,
        )}
      >
        <PositionFigure label="Available capital" view={balanceView} field="available_atomic" />
        <WealthFigure label="Total return">
          <UnknownFigure label="Total return" />
        </WealthFigure>
        <WealthFigure label="Positions">
          {positionState === 'EMPTY' ? <TextFigure>None</TextFigure> : <UnknownFigure label="Positions" />}
        </WealthFigure>
      </WealthStrip>
      <div className="wx-grid">
        <div className="wx-column">
          <section className="op-panel wx-panel" id="positions" aria-labelledby="portfolio-positions-title">
            <SectionHeading label="Positions" title="What you own" id="portfolio-positions-title" />
            <div className="op-empty-row">
              <strong>
                {positionState === 'EMPTY'
                  ? 'No investments yet'
                  : positionState === undefined
                    ? 'Your investments could not be loaded'
                    : 'Positions not available yet'}
              </strong>
              <span>
                {positionState === undefined
                  ? 'We could not load your positions right now. Try again shortly.'
                  : 'Your investments and their details will appear here once they are recorded in your account.'}
              </span>
            </div>
          </section>
          <section className="op-panel wx-panel" id="performance">
            <SectionHeading label="Performance" title="Portfolio value over time" />
            <PerformanceHistory state={performanceState} />
          </section>
          <section className="op-panel wx-panel" id="income">
            <SectionHeading label="Income" title="Distributions and income" />
            <div className="op-empty-row">
              <strong>No income recorded yet</strong>
              <span>
                Dividends, interest and distributions will appear here when they are recorded.
              </span>
            </div>
          </section>
        </div>
        <div className="wx-column">
          <section className="op-panel wx-panel" id="allocation">
            <SectionHeading
              label="Allocation"
              title="Portfolio composition"
              action={
                <Link href="/dashboard/allocation">
                  View allocation <ArrowRight size={14} aria-hidden="true" />
                </Link>
              }
            />
            <EmptyCanvas
              title="No allocation to show yet"
              detail="Your portfolio breakdown will appear when your investments have verified values."
            />
          </section>
          <section className="op-panel wx-panel">
            <SectionHeading label="Concentration" title="Exposure" />
            <EmptyCanvas
              title="No exposure details yet"
              detail="Explore your portfolio by sector, region and asset class when holdings are available."
            />
          </section>
          <nav className="op-panel wx-panel wx-shortcuts" id="documents" aria-label="Portfolio records">
            <Link href="/dashboard/documents"><FileText size={16} aria-hidden="true" /><span>Statements and account files</span><ArrowRight size={14} aria-hidden="true" /></Link>
            <Link href="/dashboard/activity"><Clock3 size={16} aria-hidden="true" /><span>Account activity</span><ArrowRight size={14} aria-hidden="true" /></Link>
          </nav>
        </div>
      </div>
    </div>
  );
}

export function AllocationExperience() {
  const { snapshot } = useProductBootstrap();
  const allocation = snapshot.allocation.state === 'READY' ? snapshot.allocation.data : undefined;
  const allocationAvailable = Boolean(
    allocation &&
      [
        allocation.modeled,
        allocation.authorized,
        allocation.executed,
        allocation.reconciled,
      ].some((projection) => projection.state === 'VALUE'),
  );

  return (
    <div className="wx-page">
      <WealthPageHeader
        title="Allocation"
        description="Review allocation information supported by your account records."
        actions={
          <Link className="op-button" href="/dashboard/portfolio">
            View portfolio <ArrowRight size={14} aria-hidden="true" />
          </Link>
        }
      />
      <WealthStrip
        labelledBy="allocation-label"
        primary={
          <>
            <span id="allocation-label">Allocation information</span>
            <strong>{allocationAvailable ? 'Available' : 'Not available yet'}</strong>
            <p>
              {allocationAvailable
                ? 'Allocation records exist for this account.'
                : 'Allocation information is not currently available for this account.'}
            </p>
          </>
        }
        note={
          allocation
            ? 'Weights are never inferred without verified positions and valuation.'
            : 'Allocation information could not be loaded. Try again shortly.'
        }
      >
        <WealthFigure label="Observed">
          <UnknownFigure label="Observed weights" />
        </WealthFigure>
        <WealthFigure label="Target">
          <UnknownFigure label="Target weights" />
        </WealthFigure>
        <WealthFigure label="Reconciled">
          <UnknownFigure label="Reconciled weights" />
        </WealthFigure>
      </WealthStrip>
      <div className="wx-grid wx-grid-even">
        <section className="op-panel wx-panel">
          <SectionHeading label="Current" title="Observed portfolio" />
          <EmptyCanvas
            title="Observed allocation unavailable"
            detail="Current weights are not inferred without canonical positions and valuation."
          />
        </section>
        <section className="op-panel wx-panel">
          <SectionHeading label="Target" title="Authorized allocation" />
          <EmptyCanvas
            title="Target allocation unavailable"
            detail="Target weights appear only when an authoritative allocation is available for this account."
          />
        </section>
      </div>
      <section className="op-panel wx-panel">
        <SectionHeading label="Decision record" title="Authority boundaries" />
        <div className="op-governance-grid">
          <div>
            <Layers3 size={17} aria-hidden="true" />
            <strong>Model</strong>
            <p>Defines a proposed capital arrangement.</p>
          </div>
          <div>
            <ShieldCheck size={17} aria-hidden="true" />
            <strong>Approval</strong>
            <p>Records explicit authority separately from modeling.</p>
          </div>
          <div>
            <Wallet size={17} aria-hidden="true" />
            <strong>Reservation</strong>
            <p>Prevents capital from being promised twice.</p>
          </div>
          <div>
            <Landmark size={17} aria-hidden="true" />
            <strong>Reconciliation</strong>
            <p>Certifies executed state against evidence.</p>
          </div>
        </div>
      </section>
    </div>
  );
}

export function ActivityExperience() {
  const { snapshot } = useProductBootstrap();
  const activity = snapshot.activity.state === 'READY' ? snapshot.activity.data : undefined;
  const funding = snapshot.fundingActivity.state === 'READY' ? snapshot.fundingActivity.data : undefined;
  const transfers = snapshot.transfers.state === 'READY' ? snapshot.transfers.data : undefined;
  return (
    <div className="wx-page">
      <WealthPageHeader
        title="Activity"
        description="Review your deposits, transfers and account activity in one place."
        actions={
          <Link className="op-button" href="/dashboard/capital">
            View capital <ArrowRight size={14} aria-hidden="true" />
          </Link>
        }
      />
      <WealthStrip
        label="Activity summary"
        note={footnote(
          !activity || !funding || !transfers
            ? 'Some activity could not be loaded. Counts that could not be loaded are not shown.'
            : null,
          'A recorded request is not a completed movement until it is verified and reconciled.',
        )}
      >
        <WealthFigure label="Recorded entries">
          {activity ? <TextFigure>{activity.total}</TextFigure> : <UnknownFigure label="Recorded entries" />}
        </WealthFigure>
        <WealthFigure label="Funding requests">
          {funding ? <TextFigure>{funding.length}</TextFigure> : <UnknownFigure label="Funding requests" />}
        </WealthFigure>
        <WealthFigure label="Transfers">
          {transfers ? <TextFigure>{transfers.length}</TextFigure> : <UnknownFigure label="Transfers" />}
        </WealthFigure>
      </WealthStrip>
      <section className="op-panel wx-panel">
        <SectionHeading label="Account activity" title="Recent activity" />
        <ActivityRows />
      </section>
    </div>
  );
}

export function InvestExperience() {
  const { snapshot } = useProductBootstrap();
  const balanceView = capitalBalanceView(snapshot.balanceSummary);
  return (
    <div className="wx-page">
      <WealthPageHeader
        title="Invest"
        description="Evaluate opportunities supported by your account without mistaking research coverage for investable inventory."
        actions={
          <Link className="op-button" href="/dashboard/portfolio">
            View portfolio <ArrowRight size={14} aria-hidden="true" />
          </Link>
        }
      />
      <WealthStrip
        labelledBy="invest-opportunities-label"
        primary={
          <>
            <span id="invest-opportunities-label">Opportunities</span>
            <strong>No investments are currently available</strong>
            <p>Investment discovery is not available yet.</p>
          </>
        }
        note={footnote(
          'Opportunities appear only when their terms, documents, risks and account eligibility are available. Neptlium does not present planned categories as current inventory.',
          positionNote(balanceView),
        )}
      >
        <PositionFigure label="Available capital" view={balanceView} field="available_atomic" />
        <WealthFigure label="Listings">
          <TextFigure>Preview only</TextFigure>
        </WealthFigure>
      </WealthStrip>
      <div className="wx-grid">
        <div className="wx-column">
          <section className="op-panel wx-panel">
            <SectionHeading label="Product standard" title="What every opportunity must establish" />
            <dl className="wx-list">
              {[
                ['Strategy', 'What the investment is designed to do.'],
                ['Terms', 'Minimums, duration, liquidity and fees.'],
                ['Documents', 'The records required to evaluate the product.'],
                ['Risks', 'Material risks presented before any allocation action.'],
                ['Eligibility', 'Whether this account may access the opportunity.'],
              ].map(([title, detail]) => (
                <div key={title}>
                  <dt>{title}</dt>
                  <dd>{detail}</dd>
                </div>
              ))}
            </dl>
          </section>
          <section className="op-panel wx-panel">
            <SectionHeading
              label="Listings"
              title="Neptlium Listings preview"
              action={
                <Link href="/dashboard/listings">
                  Explore proposed listings <ArrowRight size={14} aria-hidden="true" />
                </Link>
              }
            />
            <div className="op-empty-row">
              <strong>Investment order enrollment is unavailable</strong>
              <span>Review proposed investment orders. Enrollment is unavailable and no funds are being accepted.</span>
            </div>
          </section>
        </div>
        <div className="wx-column">
          <nav className="op-panel wx-panel wx-shortcuts" aria-label="Before you invest">
            <Link href="/dashboard/companies"><Layers3 size={16} aria-hidden="true" /><span>Company research</span><ArrowRight size={14} aria-hidden="true" /></Link>
            <Link href="/dashboard/capital"><Wallet size={16} aria-hidden="true" /><span>Review capital</span><ArrowRight size={14} aria-hidden="true" /></Link>
            <Link href="/dashboard/portfolio"><SlidersHorizontal size={16} aria-hidden="true" /><span>Portfolio</span><ArrowRight size={14} aria-hidden="true" /></Link>
          </nav>
          <p className="op-footnote">
            Company intelligence is research context, not an offer, recommendation or portfolio
            position.
          </p>
        </div>
      </div>
    </div>
  );
}

export function MoreExperience() {
  const items = [
    ['/dashboard/capital', 'Capital actions', 'Deposit, transfer and withdraw', Wallet],
    [
      '/dashboard/allocation',
      'Allocation',
      'How your investments are distributed',
      SlidersHorizontal,
    ],
    ['/dashboard/companies', 'Companies', 'Investment research and context', Layers3],
    ['/dashboard/documents', 'Documents', 'Statements and account files', FileText],
    ['/dashboard/notifications', 'Notifications', 'Account and lifecycle notices', Bell],
    ['/dashboard/settings', 'Settings', 'Profile, verification and security', ShieldCheck],
  ] as const;
  return (
    <div className="op-stack">
      <PageHeader
        eyebrow="Account"
        title="More"
        description="Capital actions, documents, notifications and account settings."
      />
      <section className="op-more-grid">
        {items.map(([href, title, detail, Icon]) => (
          <Link key={href} href={href}>
            <Icon size={18} />
            <span>
              <strong>{title}</strong>
              <small>{detail}</small>
            </span>
            <ArrowRight size={15} />
          </Link>
        ))}
      </section>
    </div>
  );
}
