'use client';

import { useActionState, useState } from 'react';
import { Button, Input, Label } from '@neptlium/ui';
import { saveBusinessSetup } from './actions';
import { businessFields, businessSetupPath, type BusinessDraft } from './fields';

export function BusinessSetupForm({ draft }: { readonly draft: BusinessDraft }) {
  const [data, setData] = useState(draft.data);
  const [result, submit, pending] = useActionState(saveBusinessSetup, {});
  return (
    <form action={submit} className="op-panel space-y-5" aria-label="Business setup">
      <input type="hidden" name="revision" value={result.revision ?? draft.revision} />
      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-3 font-medium text-text-primary">Business details</legend>
        {businessFields.map((field) => (
          <div key={field.key} className={field.key === 'activities' ? 'sm:col-span-2' : undefined}>
            <Label htmlFor={field.key}>{field.label}</Label>
            {'hint' in field && (
              <p id={`${field.key}-hint`} className="text-sm text-text-secondary">
                {field.hint}
              </p>
            )}
            {field.key === 'activities' ? (
              <textarea
                id={field.key}
                name={field.key}
                value={data[field.key] ?? ''}
                maxLength={field.maxLength}
                rows={4}
                className="mt-2 w-full rounded-md border border-border-default bg-surface-1 px-3 py-2 text-sm text-text-primary"
                onChange={(event) => setData({ ...data, [field.key]: event.target.value })}
              />
            ) : (
              <Input
                id={field.key}
                name={field.key}
                value={data[field.key] ?? ''}
                maxLength={field.maxLength}
                {...('hint' in field ? { 'aria-describedby': `${field.key}-hint` } : {})}
                className="mt-2"
                onChange={(event) => setData({ ...data, [field.key]: event.target.value })}
              />
            )}
          </div>
        ))}
      </fieldset>
      <p className="text-sm text-text-secondary">
        To review, complete all details except postal code where none applies.
      </p>
      {result.message && <p role="status">{result.message}</p>}
      {result.error && (
        <div role="alert">
          <p>{result.error}</p>
          {result.conflict && (
            <a className="op-button mt-3" href={businessSetupPath}>
              Reload saved draft
            </a>
          )}
        </div>
      )}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" value="save" name="next" disabled={pending || result.conflict}>
          Save progress
        </Button>
        <Button type="submit" value="review" name="next" disabled={pending || result.conflict}>
          Review details
        </Button>
      </div>
    </form>
  );
}
