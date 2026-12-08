'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import {
  ArrowDownToLine,
  ArrowRight,
  Bell,
  Check,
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
import type { ResourceState } from '@/lib/api/client';
import type { CanonicalBalance, FundingCapability } from '@/lib/api/financial';
import { customerStateFromCapability, customerStateFromLifecycle } from './customer-state';
import { capitalBalanceView, type CapitalBalanceView } from './capital-balance';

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

function SectionHeading({
  label,
  title,
  action,
}: {
  readonly label: string;
  readonly title: string;
  readonly action?: ReactNode;
}) {
  return (
    <div className="op-section-heading">
      <div>
        <span>{label}</span>
        <h2>{title}</h2>
      </div>
      {action}
    </div>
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

function Metric({
  label,
  balance,
  field,
  state,
}: {
  readonly label: string;
  readonly balance: CanonicalBalance | undefined;
  readonly field: 'available_atomic' | 'reserved_atomic' | 'pending_atomic' | 'total_atomic';
  readonly state: ProductStateName;
}) {
  const { snapshot } = useProductBootstrap();
  const view = capitalBalanceView(snapshot.balanceSummary);
  return (
    <div className="op-metric">
      <span>{label}</span>
      {view.kind === 'ZERO' ? (
        <span className="op-value-compact tabular-nums">{view.display}</span>
      ) : (
        <BalanceFigure balance={balance} field={field} compact />
      )}
      <ProductStateBadge state={view.kind === 'ZERO' || balance ? state : 'UNAVAILABLE'} />
    </div>
  );
}

function CapitalHeadline({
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

function PositionFigure({
  label,
  view,
  field,
}: {
  readonly label: string;
  readonly view: CapitalBalanceView;
  readonly field: 'available_atomic' | 'reserved_atomic' | 'pending_atomic';
}) {
  return (
    <div className="wx-figure">
      <dt>{label}</dt>
      <dd>
        {view.kind === 'ZERO' ? (
          <span className="op-value-compact tabular-nums">{view.display}</span>
        ) : view.kind === 'SINGLE' ? (
          <BalanceFigure balance={view.balance} field={field} compact />
        ) : (
          <span className="op-value-compact" aria-label={`${label} not available`}>—</span>
        )}
      </dd>
    </div>
  );
}

function positionNote(view: CapitalBalanceView) {
  switch (view.kind) {
    case 'MULTIPLE':
      return 'Each asset is shown separately in Capital.';
    case 'UNAVAILABLE':
      return 'Balances could not be loaded. Try again shortly.';
    default:
      return null;
  }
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
  const note = positionNote(balanceView);
  const holdings = portfolio?.positions.state;

  return (
    <div className="wx-overview">
      <header className="wx-overview-header">
        <div>
          <h1>{name ? `Welcome back, ${name}` : 'Welcome back'}</h1>
          <p>Neptlium Wealth · Personal account</p>
        </div>
        <div className="wx-actions" aria-label="Financial actions" role="group"><PrimaryActions /></div>
      </header>

      <section className="wx-position" aria-labelledby="overview-capital-label">
        <div className="wx-position-primary">
          <span id="overview-capital-label">Recorded capital</span>
          <CapitalHeadline
            view={balanceView}
            multipleNote="Shown separately because no verified combined valuation is available."
          />
          {balanceView.kind === 'ZERO' || balanceView.kind === 'SINGLE' || balanceView.kind === 'MULTIPLE' ? (
            <small><time dateTime={snapshot.asOf}>{relativeFreshness(snapshot.asOf)}</time></small>
          ) : null}
        </div>
        <dl className="wx-figures">
          <PositionFigure label="Available" view={balanceView} field="available_atomic" />
          <div className="wx-figure">
            <dt>Invested</dt>
            <dd><span className="op-value-compact" aria-label="Invested value not available">—</span></dd>
          </div>
          <PositionFigure label="Reserved" view={balanceView} field="reserved_atomic" />
        </dl>
        <p className="wx-position-note">
          {balanceView.kind === 'UNAVAILABLE' ? <ProductStateBadge state="UNAVAILABLE" /> : null}
          <span>{note ? `${note} ` : ''}Invested value appears once a verified portfolio valuation exists.</span>
        </p>
      </section>

      <div className="wx-overview-grid">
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
  const balances =
    balanceView.kind === 'SINGLE'
      ? [balanceView.balance]
      : balanceView.kind === 'MULTIPLE'
        ? balanceView.balances
        : [];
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
    <div className="op-stack">
      <PageHeader
        eyebrow="Capital"
        title="Manage your money"
        description="Add funds, review balances and manage money available to your personal account."
        actions={<PrimaryActions />}
      />
      <section className="op-hero">
        <div className="op-hero-primary">
          <span>Your capital</span>
          <CapitalHeadline view={balanceView} multipleNote="Values remain separated by asset." />
          <small>{relativeFreshness(snapshot.asOf)}</small>
        </div>
        <div className="op-metric-grid">
          <Metric
            label="Available"
            balance={balance}
            field="available_atomic"
            state="AVAILABLE"
          />
          <Metric label="Reserved" balance={balance} field="reserved_atomic" state="RESERVED" />
          <Metric label="Pending" balance={balance} field="pending_atomic" state="PENDING" />
        </div>
      </section>
      <section className="op-panel">
        <SectionHeading label="State" title="Capital breakdown" />
        {balance && total > 0n ? (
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
        ) : (
          <div className="op-empty-row">
            <strong>No capital breakdown yet</strong>
            <span>Your capital breakdown will appear when verified balances are available.</span>
          </div>
        )}
      </section>
      <section className="op-grid-2">
        <article className="op-panel">
          <SectionHeading
            label="Funding"
            title="Add funds"
            action={
              liveFunding.length ? (
                <Link href="/dashboard/deposit">
                  Add funds <ArrowRight size={14} />
                </Link>
              ) : null
            }
          />
          <div className="op-row-list">
            {snapshot.fundingCapabilities.state !== 'READY' ? (
              <div className="op-empty-row">
                <strong>Funding methods unavailable</strong>
                <span>We could not confirm which funding methods are available right now.</span>
              </div>
            ) : funding.length ? (
              funding.map((item) => (
                <div className="op-data-row" key={item.code}>
                  <span>
                    <strong>{item.asset}</strong>
                    <small>{item.network}</small>
                  </span>
                  <ProductStateBadge
                    state={customerStateFromCapability(item.state).state === 'AVAILABLE' ? 'AVAILABLE' : customerStateFromCapability(item.state).state === 'RESTRICTED' ? 'RESTRICTED' : 'UNAVAILABLE'}
                  >
                    {customerStateFromCapability(item.state).label}
                  </ProductStateBadge>
                </div>
              ))
            ) : (
              <div className="op-empty-row">
                <strong>No funding methods available</strong>
                <span>There are no funding methods available for this account right now.</span>
              </div>
            )}
          </div>
        </article>
        <article className="op-panel">
          <SectionHeading label="Funding" title="Recent funding" />
          <div className="op-row-list">
            {activity.length ? (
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
        </article>
      </section>
      <section className="op-panel">
        <SectionHeading label="History" title="Capital activity" />
        <ActivityRows />
      </section>
      <p className="op-footnote">
        {transferCapabilitiesAvailable && liveTransfers.length
          ? 'Transfer and withdrawal options are available from this Capital account.'
          : 'Transfer and withdrawal are not currently available for this account.'}
      </p>
    </div>
  );
}

export function PortfolioExperience() {
  const { snapshot } = useProductBootstrap();
  const portfolio = snapshot.portfolio.state === 'READY' ? snapshot.portfolio.data : undefined;
  const portfolioAvailable = portfolio !== undefined;
  const positionState = portfolio?.positions.state ?? 'UNAVAILABLE';
  const performanceState = portfolio?.performance.state ?? 'UNAVAILABLE';
  const valueState = portfolio?.value.state ?? 'UNAVAILABLE';
  return (
    <div className="op-stack">
      <PageHeader
        eyebrow="Portfolio"
        title="Your portfolio"
        description="Explore your holdings, allocation and investment performance in one place."
        actions={
          <>
            <Link className="op-button op-button-primary" href="/dashboard/invest">
              Explore investments <ArrowRight size={14} />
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
      <section className="op-hero" id="overview" aria-labelledby="portfolio-overview-title">
        <div className="op-hero-primary">
          <span id="portfolio-overview-title">Portfolio value</span>
          <strong>—</strong>
          <p>
            {valueState === 'UNAVAILABLE'
              ? 'Your portfolio value will appear once investments are recorded.'
              : 'Your portfolio value is not available to display right now.'}
          </p>
          <small>{relativeFreshness(snapshot.asOf)}</small>
        </div>
        <div className="op-metric-grid">
          <div className="op-metric">
            <span>Available capital</span>
            <strong>—</strong>
            <ProductStateBadge state="UNAVAILABLE" />
          </div>
          <div className="op-metric">
            <span>Total return</span>
            <strong>—</strong>
            <ProductStateBadge state={performanceState === 'VALUE' ? 'AVAILABLE' : 'UNAVAILABLE'} />
          </div>
          <div className="op-metric">
            <span>Positions</span>
            <strong>—</strong>
            <ProductStateBadge state={positionState === 'VALUE' ? 'AVAILABLE' : 'UNAVAILABLE'} />
          </div>
        </div>
      </section>
      <section className="op-panel" id="positions" aria-labelledby="portfolio-positions-title">
        <SectionHeading label="Positions" title="What you own" />
        <div className="op-empty-row">
          <strong id="portfolio-positions-title">
            {positionState === 'EMPTY'
              ? 'No investments yet'
              : 'Your investments could not be loaded'}
          </strong>
          <span>
            Your investments and their details will appear here once they are recorded in your account.
          </span>
        </div>
      </section>
      <section className="op-grid-2" id="allocation" aria-labelledby="portfolio-allocation-title">
        <article className="op-panel">
          <SectionHeading
            label="Allocation"
            title="Portfolio composition"
            action={
              <Link href="/dashboard/allocation">
                View allocation <ArrowRight size={14} />
              </Link>
            }
          />
          <EmptyCanvas
            title="No allocation to show yet"
            detail="Your portfolio breakdown will appear when your investments have verified values."
          />
        </article>
        <article className="op-panel">
          <SectionHeading label="Concentration" title="Exposure" />
          <EmptyCanvas
            title="No exposure details yet"
            detail="Explore your portfolio by sector, region and asset class when holdings are available."
          />
        </article>
      </section>
      <section className="op-panel op-chart-panel" id="performance">
        <SectionHeading label="Performance" title="Portfolio value over time" />
        <PerformanceHistory state={performanceState} />
      </section>
      <section className="op-grid-2">
        <article className="op-panel">
          <div id="income">
            <SectionHeading label="Income" title="Distributions and income" />
            <div className="op-empty-row">
              <strong>No income recorded yet</strong>
              <span>
                Dividends, interest and distributions will appear here when they are recorded.
              </span>
            </div>
          </div>
        </article>
        <article className="op-panel">
          <div id="documents">
            <SectionHeading
              label="Documents"
              title="Portfolio records"
              action={
                <Link href="/dashboard/documents">
                  View documents <ArrowRight size={14} />
                </Link>
              }
            />
            <div className="op-empty-row">
              <strong>Statements and account files</strong>
              <span>
                View statements and documents associated with your account.
              </span>
            </div>
          </div>
        </article>
      </section>
      <p className="op-footnote">
        {portfolioAvailable
          ? 'Portfolio figures reflect available account records.'
          : 'Some portfolio information is temporarily unavailable. Please try again later.'}
      </p>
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
    <div className="op-stack">
      <PageHeader
        eyebrow="Allocation"
        title="Allocation"
        description="Review allocation information supported by your account records."
      />
      <section className="op-state-hero">
        <span>Allocation information</span>
        <strong>{allocationAvailable ? 'Available' : 'Unavailable'}</strong>
        <ProductStateBadge state={allocationAvailable ? 'AVAILABLE' : 'UNAVAILABLE'} />
        {!allocationAvailable ? (
          <p>Allocation information is not currently available for this account.</p>
        ) : null}
      </section>
      <section className="op-grid-2">
        <article className="op-panel">
          <SectionHeading label="Current" title="Observed portfolio" />
          <EmptyCanvas
            title="Observed allocation unavailable"
            detail="Current weights are not inferred without canonical positions and valuation."
          />
        </article>
        <article className="op-panel">
          <SectionHeading label="Target" title="Authorized allocation" />
          <EmptyCanvas
            title="Target allocation unavailable"
            detail="Target weights appear only when an authoritative allocation is available for this account."
          />
        </article>
      </section>
      <section className="op-panel">
        <SectionHeading label="Decision record" title="Authority boundaries" />
        <div className="op-governance-grid">
          <div>
            <Layers3 size={17} />
            <strong>Model</strong>
            <p>Defines a proposed capital arrangement.</p>
          </div>
          <div>
            <ShieldCheck size={17} />
            <strong>Approval</strong>
            <p>Records explicit authority separately from modeling.</p>
          </div>
          <div>
            <Wallet size={17} />
            <strong>Reservation</strong>
            <p>Prevents capital from being promised twice.</p>
          </div>
          <div>
            <Landmark size={17} />
            <strong>Reconciliation</strong>
            <p>Certifies executed state against evidence.</p>
          </div>
        </div>
      </section>
    </div>
  );
}

export function ActivityExperience() {
  return (
    <div className="op-stack">
      <PageHeader
        eyebrow="Activity"
        title="Account activity"
        description="Review your deposits, transfers and account activity in one place."
      />
      <section className="op-panel">
        <SectionHeading label="Account activity" title="Recent activity" />
        <ActivityRows />
      </section>
    </div>
  );
}

export function InvestExperience() {
  return (
    <div className="op-stack">
      <PageHeader
        eyebrow="Invest"
        title="Discover investments"
        description="Evaluate opportunities supported by your account without mistaking research coverage for investable inventory."
        actions={
          <Link className="op-button" href="/dashboard/portfolio">
            View portfolio <ArrowRight size={14} />
          </Link>
        }
      />
      <section className="op-panel op-chart-panel">
        <SectionHeading label="Opportunities" title="No investments are currently available" />
        <EmptyCanvas
          title="Investment discovery is not available yet"
          detail="Opportunities will appear here only when their terms, documents, risks and account eligibility are available. Neptlium does not present planned categories as current inventory."
        />
      </section>
      <section className="op-panel">
        <SectionHeading label="Product standard" title="What every opportunity must establish" />
        <div className="op-readiness-grid">
          {[
            ['Strategy', 'What the investment is designed to do.'],
            ['Terms', 'Minimums, duration, liquidity and fees.'],
            ['Documents', 'The records required to evaluate the product.'],
            ['Risks', 'Material risks presented before any allocation action.'],
            ['Eligibility', 'Whether this account may access the opportunity.'],
          ].map(([title, detail]) => (
            <div key={title}>
              <ShieldCheck size={16} aria-hidden="true" />
              <strong>{title}</strong>
              <span>{detail}</span>
            </div>
          ))}
        </div>
      </section>
      <section className="op-grid-2">
        <article className="op-panel">
          <SectionHeading label="Intelligence" title="Research before you act" />
          <p className="text-sm leading-6 text-text-secondary">
            Company intelligence is research context, not an offer, recommendation or portfolio
            position.
          </p>
          <Link className="op-inline-link" href="/dashboard/companies">
            Explore company research <ArrowRight size={14} />
          </Link>
        </article>
        <article className="op-panel">
          <SectionHeading label="Capital" title="Available to invest" />
          <p className="text-sm leading-6 text-text-secondary">
            Review your capital and the funding routes currently available to your account.
          </p>
          <Link className="op-inline-link" href="/dashboard/capital">
            Review capital <ArrowRight size={14} />
          </Link>
        </article>
      </section>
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
