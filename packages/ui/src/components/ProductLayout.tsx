import { NeptliumMark, NeptliumWordmark } from '../shell/NeptliumMark';
import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from './utils/cn';

export function Stack({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('flex flex-col gap-6', className)} {...props} />;
}

export function Surface({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('rounded-md bg-surface-1', className)} {...props} />;
}

export function Group({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('divide-y divide-border-hairline', className)} {...props} />;
}

export function Row({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn('flex min-h-14 items-center justify-between gap-4 py-3', className)}
      {...props}
    />
  );
}

export function Divider({ className, ...props }: HTMLAttributes<HTMLHRElement>) {
  return <hr className={cn('border-0 border-t border-border-hairline', className)} {...props} />;
}

export function Section({
  title,
  description,
  action,
  children,
  className,
}: HTMLAttributes<HTMLElement> & {
  readonly title?: string;
  readonly description?: string;
  readonly action?: ReactNode;
}) {
  return (
    <section className={cn('space-y-4', className)}>
      {(title || description || action) && (
        <header className="flex items-end justify-between gap-4">
          <div className="min-w-0">
            {title && <h2 className="text-base font-semibold text-text-primary">{title}</h2>}
            {description && <p className="mt-1 text-sm text-text-muted">{description}</p>}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </header>
      )}
      {children}
    </section>
  );
}


/** One semantic page-heading primitive for editorial and operational surfaces. */
export interface ExperienceHeadingProps {
  readonly title: string;
  readonly description?: string | undefined;
  readonly eyebrow?: string | undefined;
  readonly actions?: ReactNode;
  readonly badge?: ReactNode;
  readonly titleId?: string;
  readonly level?: 1 | 2;
  readonly density?: 'editorial' | 'operational' | 'compact';
  readonly split?: boolean;
  readonly className?: string;
  readonly titleClassName?: string;
  readonly descriptionClassName?: string;
  readonly eyebrowClassName?: string;
}

export function ExperienceHeading({
  title, description, eyebrow, actions, badge, titleId, level = 1,
  density = 'operational', split = false, className, titleClassName,
  descriptionClassName, eyebrowClassName,
}: ExperienceHeadingProps) {
  const Heading = level === 1 ? 'h1' : 'h2';
  const descriptionElement = description && (
    <p className={cn('nxs-heading-description', descriptionClassName)}>{description}</p>
  );
  return (
    <header
      className={cn('nxs-heading', className)}
      data-nxs-density={density}
      data-nxs-split={split || undefined}
    >
      <div className="nxs-heading-body">
        {eyebrow && <p className={cn('nxs-heading-eyebrow', eyebrowClassName)}>{eyebrow}</p>}
        <div className="nxs-heading-title-row">
          <Heading id={titleId} className={cn('nxs-heading-title', titleClassName)}>{title}</Heading>
          {badge}
        </div>
        {!split && descriptionElement}
      </div>
      {split && descriptionElement}
      {actions && <div className="nxs-heading-actions">{actions}</div>}
    </header>
  );
}

/** Uses the original NXN geometry and never introduces a second wordmark. */
export function ExperienceBrand({ className, decorative = false }: {
  readonly className?: string;
  readonly decorative?: boolean;
}) {
  return (
    <div className={cn('nxs-brand-signature', className)}>
      <NeptliumMark size={24} decorative />
      <NeptliumWordmark width={100} decorative={decorative} />
    </div>
  );
}
