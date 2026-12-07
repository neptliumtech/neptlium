/**
 * Storybook stand-in for `next/link`. Renders a plain anchor and records the destination as a
 * Storybook action instead of navigating the preview frame.
 */
import { forwardRef, type AnchorHTMLAttributes, type ReactNode } from 'react';
import { action } from 'storybook/actions';

type UrlObject = {
  readonly pathname?: string | null;
  readonly query?: Record<string, string | number | boolean | null | undefined> | null;
  readonly hash?: string | null;
};

export interface LinkProps extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> {
  readonly href: string | UrlObject;
  readonly children?: ReactNode;
  readonly prefetch?: boolean | 'auto' | null;
  readonly replace?: boolean;
  readonly scroll?: boolean;
  readonly shallow?: boolean;
  readonly passHref?: boolean;
  readonly legacyBehavior?: boolean;
  readonly locale?: string | false;
}

function toHref(href: string | UrlObject): string {
  if (typeof href === 'string') return href;
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(href.query ?? {})) {
    if (value != null) query.set(key, String(value));
  }
  const search = query.toString();
  const hash = href.hash ? (href.hash.startsWith('#') ? href.hash : `#${href.hash}`) : '';
  return `${href.pathname ?? ''}${search ? `?${search}` : ''}${hash}`;
}

const recordNavigation = action('next/link navigate');

const Link = forwardRef<HTMLAnchorElement, LinkProps>(function Link(
  {
    href,
    onClick,
    prefetch: _prefetch,
    replace: _replace,
    scroll: _scroll,
    shallow: _shallow,
    passHref: _passHref,
    legacyBehavior: _legacy,
    locale: _locale,
    ...rest
  },
  ref,
) {
  const url = toHref(href);
  return (
    <a
      ref={ref}
      href={url}
      onClick={(event) => {
        onClick?.(event);
        if (event.defaultPrevented) return;
        event.preventDefault();
        recordNavigation(url);
      }}
      {...rest}
    />
  );
});

export default Link;
