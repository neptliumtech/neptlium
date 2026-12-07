'use client';

import { Check, Circle } from 'lucide-react';

const requirements = [
  ['8+ characters', (value: string) => value.length >= 8],
  ['1 uppercase letter', (value: string) => /[A-Z]/.test(value)],
  ['1 number', (value: string) => /\d/.test(value)],
  ['1 special character', (value: string) => /[^A-Za-z0-9\s]/.test(value) && !/\s/.test(value)],
] as const;

export function PasswordRequirements({
  password,
  id,
}: {
  readonly password: string;
  readonly id?: string;
}) {
  return (
    <ul
      id={id}
      className="grid grid-cols-2 gap-x-3 gap-y-1 text-body-sm text-text-muted"
      aria-label="Password requirements"
    >
      {requirements.map(([label, passes]) => {
        const met = passes(password);
        const Icon = met ? Check : Circle;
        return (
          <li
            key={label}
            className={
              met ? 'flex items-center gap-2 text-text-primary' : 'flex items-center gap-2'
            }
          >
            <Icon
              className={met ? 'size-3.5 shrink-0 text-success' : 'size-3 shrink-0'}
              aria-hidden="true"
            />
            {label}
            <span className="sr-only">{met ? '(met)' : '(not met)'}</span>
          </li>
        );
      })}
    </ul>
  );
}
