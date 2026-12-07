import type { Meta, StoryObj } from '@storybook/react-vite';
import {
  AuthorityProgress,
  Button,
  EvidenceStatus,
  FinancialStatus,
  RestrictedState,
  type FinancialState,
} from '../../src';

const financialStates: readonly FinancialState[] = [
  'available',
  'pending',
  'processing',
  'settled',
  'reconciling',
  'failed',
  'restricted',
  'unknown',
  'unavailable',
];

const meta = {
  title: 'Components/FinancialState',
  component: FinancialStatus,
  args: { state: 'pending' },
  argTypes: { state: { control: 'select', options: financialStates } },
} satisfies Meta<typeof FinancialStatus>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const AllStates: Story = {
  render: () => (
    <div className="flex flex-wrap gap-2">
      {financialStates.map((state) => (
        <FinancialStatus key={state} state={state} />
      ))}
    </div>
  ),
};

export const Authority: Story = {
  render: () => (
    <div className="max-w-3xl">
      <AuthorityProgress
        current="evidence"
        completed={[
          'intent',
          'preflight',
          'review',
          'authorization',
          'submission',
          'provider-processing',
        ]}
      />
    </div>
  ),
};

/** Provider evidence alone does not establish canonical posting or reconciliation. */
export const Evidence: Story = {
  render: () => (
    <div className="max-w-3xl">
      <EvidenceStatus observed canonical={false} reconciled={false} />
    </div>
  ),
};

export const Restricted: Story = {
  render: () => (
    <RestrictedState
      className="max-w-2xl"
      title="Transfers unavailable"
      description="Transfers stay unavailable until identity verification is complete and the transfer capability is live."
    >
      <Button size="sm" variant="secondary">
        Review verification
      </Button>
    </RestrictedState>
  ),
};
