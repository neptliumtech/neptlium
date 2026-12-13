import Link from 'next/link';
import type { ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';

/**
 * Wealth page composition (WX): a compact header with actions, an optional
 * figure strip with one footnote, and planes laid out in a grid. Styles live
 * in app/authenticated-product.css under the wx-* prefix.
 */

export function WealthPageHeader({
  title,
  description,
  actions,
  actionsLabel,
  back,
}: {
  readonly title: string;
  readonly description?: string;
  readonly actions?: ReactNode;
  readonly actionsLabel?: string;
  readonly back?: { readonly href: string; readonly label: string };
}) {
  return (
    <header className="wx-page-header">
      <div>
        {back ? (
          <Link className="wx-back" href={back.href}>
            <ArrowLeft size={14} aria-hidden="true" /> {back.label}
          </Link>
        ) : null}
        <h1>{title}</h1>
        {description ? <p>{description}</p> : null}
      </div>
      {actions ? (
        <div className="wx-actions" role="group" aria-label={actionsLabel ?? `${title} actions`}>
          {actions}
        </div>
      ) : null}
    </header>
  );
}

export function SectionHeading({
  label,
  title,
  action,
  id,
}: {
  readonly label: string;
  readonly title: string;
  readonly action?: ReactNode;
  readonly id?: string;
}) {
  return (
    <div className="op-section-heading">
      <div>
        <span>{label}</span>
        <h2 id={id}>{title}</h2>
      </div>
      {action}
    </div>
  );
}

/**
 * A figure strip. Figures that are not established render an unknown marker
 * and the strip carries one footnote explaining why, instead of a badge per
 * figure.
 */
export function WealthStrip({
  label,
  labelledBy,
  primary,
  children,
  note,
  id,
}: {
  readonly label?: string;
  readonly labelledBy?: string;
  readonly primary?: ReactNode;
  readonly children?: ReactNode;
  readonly note?: ReactNode;
  readonly id?: string;
}) {
  return (
    <section
      id={id}
      className={primary ? 'wx-position' : 'wx-position wx-position-figures-only'}
      aria-label={labelledBy ? undefined : label}
      aria-labelledby={labelledBy}
    >
      {primary ? <div className="wx-position-primary">{primary}</div> : null}
      {children ? <dl className="wx-figures">{children}</dl> : null}
      {note ? <p className="wx-position-note">{note}</p> : null}
    </section>
  );
}

export function WealthFigure({
  label,
  children,
}: {
  readonly label: string;
  readonly children: ReactNode;
}) {
  return (
    <div className="wx-figure">
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

/** A figure that is not established. Never rendered as zero. */
export function UnknownFigure({ label }: { readonly label: string }) {
  return (
    <span className="op-value-compact" aria-label={`${label} not available`}>
      —
    </span>
  );
}

/** A figure established by a recorded count or fact, such as 0 unread. */
export function TextFigure({ children }: { readonly children: ReactNode }) {
  return <span className="op-value-compact tabular-nums">{children}</span>;
}
