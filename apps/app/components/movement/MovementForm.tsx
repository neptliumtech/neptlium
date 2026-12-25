'use client';

import { useActionState, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Button, Input, Label } from '@neptlium/ui';
import type { FundingCapability, TransferAlias } from '@/lib/api/financial';
import { formatAtomicAmount } from '@/components/product/ProductState';
import { reviewMovement } from './actions';

export function MovementForm({
  capabilities,
  destinations,
  intent,
}: {
  readonly capabilities: readonly FundingCapability[];
  readonly destinations: readonly TransferAlias[];
  readonly intent: 'transfer' | 'withdrawal';
}) {
  const [review, submit, pending] = useActionState(reviewMovement, { state: 'idle' });
  const [capability, setCapability] = useState('');
  const [destination, setDestination] = useState('');
  const [amount, setAmount] = useState('');
  const [editing, setEditing] = useState(true);
  const heading = useRef<HTMLHeadingElement>(null);
  const firstField = useRef<HTMLSelectElement>(null);
  const selectedRoute = capabilities.find(({ code }) => code === capability);

  useEffect(() => {
    if (review.state === 'review' && !editing && !pending) heading.current?.focus();
  }, [review, editing, pending]);

  function edit() {
    setEditing(true);
    requestAnimationFrame(() => firstField.current?.focus());
  }

  if (review.state === 'review' && !editing && !pending) {
    const rows = [
      ['From', 'Personal Capital account'],
      ['Asset and network', `${review.asset} · ${review.network}`],
      ['Saved destination', review.destination],
      ['Amount', formatAtomicAmount(review.amountAtomic, review.asset, review.decimals)],
      [
        'Available at review',
        formatAtomicAmount(review.availableAtomic, review.asset, review.decimals),
      ],
      ['Fee', 'Quote unavailable'],
    ];
    return (
      <section className="op-panel" aria-labelledby="movement-review">
        <h2 ref={heading} tabIndex={-1} id="movement-review">
          Review {intent}
        </h2>
        <dl className="op-row-list mt-4">
          {rows.map(([label, value]) => (
            <div className="op-data-row" key={label}>
              <dt>{label}</dt>
              <dd className="min-w-0 break-words font-medium">{value}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 text-sm text-text-secondary">
          A fee quote, destination network eligibility and security authorization are required
          before submission. Authorization is currently unavailable. This review did not reserve or
          move funds.
        </p>
        <Button className="mt-4" onClick={edit}>
          Edit details
        </Button>
      </section>
    );
  }

  return (
    <section className="op-panel" aria-labelledby="movement-details">
      <h2 id="movement-details">
        {intent === 'withdrawal' ? 'Digital asset withdrawal' : 'Digital asset transfer'}
      </h2>
      <p className="mt-2 text-sm text-text-secondary">From your Personal Capital account.</p>
      {!capabilities.length || !destinations.length ? (
        <div className="mt-4 space-y-3">
          {!capabilities.length && <p>No digital asset routes are available for review.</p>}
          {!destinations.length && (
            <p>Add a destination and complete verification before entering an amount.</p>
          )}
          <Link className="op-button" href="/dashboard/capital-account#destinations">
            Manage destinations
          </Link>
        </div>
      ) : (
        <form
          className="mt-4 max-w-lg space-y-4"
          action={(data) => {
            setEditing(false);
            submit(data);
          }}
        >
          <fieldset disabled={pending} className="space-y-4">
            <legend className="sr-only">Movement details</legend>
            <div>
              <Label htmlFor="movement-asset">Asset and network</Label>
              <select
                ref={firstField}
                id="movement-asset"
                name="capability"
                aria-describedby={
                  selectedRoute && selectedRoute.state !== 'ENABLED'
                    ? 'movement-route-status'
                    : undefined
                }
                value={capability}
                onChange={(event) => setCapability(event.target.value)}
                className="mt-2 h-11 w-full rounded-md border border-border-default bg-surface-1 px-3 text-sm text-text-primary"
                required
              >
                <option value="">Choose an asset and network</option>
                {capabilities.map((item) => (
                  <option key={item.code} value={item.code}>
                    {item.asset} · {item.network}
                  </option>
                ))}
              </select>
              {selectedRoute && selectedRoute.state !== 'ENABLED' && (
                <p id="movement-route-status" className="mt-2 text-sm text-text-secondary">
                  Sending on this network is currently restricted.
                </p>
              )}
            </div>
            <div>
              <Label htmlFor="movement-destination">Saved destination</Label>
              <select
                id="movement-destination"
                name="destination"
                value={destination}
                onChange={(event) => setDestination(event.target.value)}
                className="mt-2 h-11 w-full rounded-md border border-border-default bg-surface-1 px-3 text-sm text-text-primary"
                required
              >
                <option value="">Choose a verified destination</option>
                {destinations.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.alias}
                  </option>
                ))}
              </select>
              <Link className="op-inline-link mt-2" href="/dashboard/capital-account#destinations">
                Manage destinations
              </Link>
            </div>
            <div>
              <Label htmlFor="movement-amount">Amount</Label>
              <Input
                id="movement-amount"
                name="amount"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                inputMode="decimal"
                maxLength={80}
                className="mt-2"
                required
              />
            </div>
          </fieldset>
          {review.state === 'error' && !pending && <p role="alert">{review.message}</p>}
          <Button type="submit" disabled={pending}>
            {pending ? 'Checking details…' : `Review ${intent}`}
          </Button>
        </form>
      )}
    </section>
  );
}
