import Link from 'next/link';
import type { ComponentProps } from 'react';
import styles from '@/app/home-elite.module.css';

/** A navigation action, not a button. Native Link/anchor semantics are preserved. */
export function MarketingLink({ variant, ...props }: ComponentProps<typeof Link> & { variant: 'primary' | 'secondary' | 'textLink' }) {
  return <Link {...props} className={[styles[variant], props.className].filter(Boolean).join(' ')} />;
}
