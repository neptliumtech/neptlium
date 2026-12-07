'use client';

import type { ReactNode } from 'react';
import { MotionConfig } from 'framer-motion';
import { Briefcase, Gauge, LayoutDashboard, List, ShieldCheck } from 'lucide-react';
import { EntryFrame } from './EntryFrame';

export interface AuthShellProps {
  readonly children: ReactNode;
}

// Describes what each area shows, never what an account holds.
const areas = [
  { icon: LayoutDashboard, label: 'Overview', detail: 'Recorded capital and recent activity' },
  { icon: Briefcase, label: 'Portfolio', detail: 'Holdings once verified positions are recorded' },
  { icon: Gauge, label: 'Capital', detail: 'Available, pending and unknown amounts kept apart' },
  { icon: List, label: 'Activity', detail: 'Transactions with their current status' },
] as const;

function WealthContext() {
  return (
    <>
      <p className="wx-entry-eyebrow">Neptlium Wealth</p>
      <h2>Your capital. Your portfolio. One clear view.</h2>
      <p>One personal account for investing, portfolio and capital records.</p>
      <ul className="wx-entry-list" aria-label="In Neptlium Wealth">
        {areas.map(({ icon: Icon, label, detail }) => (
          <li key={label}>
            <Icon className="size-4" aria-hidden="true" />
            <span>
              <strong>{label}</strong>
              <span>{detail}</span>
            </span>
          </li>
        ))}
      </ul>
      <p className="wx-entry-note">
        <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        Signing in confirms your identity. Neptlium checks access to each part of your account on
        every request.
      </p>
    </>
  );
}

export function AuthShell({ children }: AuthShellProps) {
  return (
    <MotionConfig reducedMotion="user">
      <EntryFrame context={<WealthContext />}>{children}</EntryFrame>
    </MotionConfig>
  );
}
