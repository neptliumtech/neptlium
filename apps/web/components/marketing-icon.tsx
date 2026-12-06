import { ArrowRight, ArrowUpRight, ChevronDown, ChevronLeft, ChevronRight, Mail, Menu, X } from 'lucide-react';

const icons = {
  forward: ArrowRight,
  diagonal: ArrowUpRight,
  expand: ChevronDown,
  back: ChevronLeft,
  next: ChevronRight,
  menu: Menu,
  mail: Mail,
  close: X,
} as const;

/** Decorative icons accompany visible labels or separately accessible controls. */
export function MarketingIcon({ name }: { name: keyof typeof icons }) {
  const Icon = icons[name];
  return <Icon aria-hidden="true" focusable="false" strokeWidth={1.75} />;
}
