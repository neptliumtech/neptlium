import type { ReactNode } from 'react';

export interface EntryHeadingProps {
  readonly title: string;
  readonly icon?: ReactNode;
  readonly children?: ReactNode;
  /** Announce the description as a status update, for example after an email is sent. */
  readonly live?: boolean;
}

export function EntryHeading({ title, icon, children, live = false }: EntryHeadingProps) {
  return (
    <div className="wx-entry-heading">
      {icon ? (
        <span className="wx-entry-icon" aria-hidden="true">
          {icon}
        </span>
      ) : null}
      <h1 className="wx-entry-title">{title}</h1>
      {children ? (
        <p className="wx-entry-lede" role={live ? 'status' : undefined}>
          {children}
        </p>
      ) : null}
    </div>
  );
}
