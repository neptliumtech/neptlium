'use client';

import type { ReactNode } from 'react';
import { MotionConfig } from 'framer-motion';
import { Check } from 'lucide-react';
import { SignOutButton } from '@/components/security/SignOutButton';
import { EntryFrame } from '../../(auth)/components/EntryFrame';
import { onboardingSteps } from '../wizard-steps';

export interface OnboardingShellProps {
  readonly children: ReactNode;
  /** One-based current step; omitted when setup cannot be shown. */
  readonly step?: number;
  readonly totalSteps?: number;
}

function SetupContext({ step }: { readonly step: number | undefined }) {
  return (
    <>
      <p className="wx-entry-eyebrow">Wealth setup</p>
      <h2>Set up your Wealth profile.</h2>
      <p>Two short steps confirm who holds this personal account.</p>
      <ol className="wx-entry-list wx-steps" aria-label="Setup steps">
        {onboardingSteps.map(({ key, label }, index) => {
          const number = index + 1;
          const current = number === step;
          const complete = step !== undefined && number < step;
          return (
            <li
              key={key}
              aria-current={current ? 'step' : undefined}
              className={complete ? 'is-complete' : undefined}
            >
              <span className="wx-step-marker" aria-hidden="true">
                {complete ? <Check className="size-3" /> : number}
              </span>
              <span>
                <strong>{label}</strong>
                <span>{complete ? 'Complete' : current ? 'In progress' : 'Not started'}</span>
              </span>
            </li>
          );
        })}
      </ol>
      <p className="wx-entry-note">
        Your personal account stays separate from any organization you may later join in Neptlium
        Treasury.
      </p>
    </>
  );
}

export function OnboardingShell({ children, step, totalSteps }: OnboardingShellProps) {
  const label = step ? onboardingSteps[step - 1]?.label : undefined;
  return (
    <MotionConfig reducedMotion="user">
      <EntryFrame
        context={<SetupContext step={step} />}
        action={<SignOutButton className="h-11" />}
      >
        {step && totalSteps ? (
          <div className="wx-progress">
            <p className="wx-progress-meta">
              <span>{label ?? 'Wealth setup'}</span>
              <span className="tabular-nums">
                Step {step} of {totalSteps}
              </span>
            </p>
            <div className="wx-progress-bar" aria-hidden="true">
              {Array.from({ length: totalSteps }, (_, index) => (
                <i key={index} className={index < step ? 'is-active' : undefined} />
              ))}
            </div>
          </div>
        ) : null}
        {children}
      </EntryFrame>
    </MotionConfig>
  );
}
