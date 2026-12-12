import type { ReactNode } from 'react';
import { CheckCircle2, CircleAlert, Info } from 'lucide-react';

const icons = { error: CircleAlert, success: CheckCircle2, info: Info } as const;

/** Inline entry feedback. The icon and wording carry the state; color only reinforces it. */
export function AuthNotice({
  children,
  variant = 'error',
  id,
}: {
  readonly children: ReactNode;
  readonly variant?: keyof typeof icons;
  readonly id?: string;
}) {
  const Icon = icons[variant];
  return (
    <div
      id={id}
      role={variant === 'error' ? 'alert' : 'status'}
      className="wx-notice"
      data-tone={variant}
    >
      <Icon className="size-4 shrink-0" aria-hidden="true" />
      <p>{children}</p>
    </div>
  );
}
