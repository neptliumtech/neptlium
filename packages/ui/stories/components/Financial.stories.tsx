import type { Meta, StoryObj } from '@storybook/react-vite';
import { AssetAmount, Money, type FinancialAvailability } from '../../src';

const states: readonly FinancialAvailability[] = ['ready', 'pending', 'unavailable', 'masked'];

/**
 * Amounts render a value only when the state is ready and a value is present. A missing value renders
 * as Unavailable, never as zero (UNKNOWN != ZERO). Values here are fixtures, not customer data.
 */
const meta = {
  title: 'Components/Financial',
  component: Money,
  args: { value: 12500.5, currency: 'USD', state: 'ready' },
  argTypes: { state: { control: 'select', options: states } },
} satisfies Meta<typeof Money>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const MoneyStates: Story = {
  render: () => (
    <dl className="grid max-w-md grid-cols-[8rem_1fr] gap-y-2 text-body-sm">
      {states.map((state) => (
        <div key={state} className="contents">
          <dt className="text-text-muted">{state}</dt>
          <dd className="text-text-primary">
            <Money value={12500.5} state={state} />
          </dd>
        </div>
      ))}
      <dt className="text-text-muted">ready, no value</dt>
      <dd className="text-text-primary">
        <Money value={null} />
      </dd>
    </dl>
  ),
};

export const AssetAmounts: Story = {
  render: () => (
    <dl className="grid max-w-md grid-cols-[8rem_1fr] gap-y-2 text-body-sm">
      <dt className="text-text-muted">USDC</dt>
      <dd className="text-text-primary">
        <AssetAmount asset="USDC" value={250} />
      </dd>
      <dt className="text-text-muted">ETH</dt>
      <dd className="text-text-primary">
        <AssetAmount asset="ETH" value={0.125} />
      </dd>
      <dt className="text-text-muted">BTC pending</dt>
      <dd className="text-text-primary">
        <AssetAmount asset="BTC" state="pending" />
      </dd>
      <dt className="text-text-muted">BTC unknown</dt>
      <dd className="text-text-primary">
        <AssetAmount asset="BTC" value={null} />
      </dd>
    </dl>
  ),
};
