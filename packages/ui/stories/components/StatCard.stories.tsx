import type { Meta, StoryObj } from '@storybook/react-vite';
import { Wallet } from 'lucide-react';
import { StatCard } from '../../src';

/** Values are fixtures. Unknown figures stay labelled as unavailable rather than zero. */
const meta = {
  title: 'Components/StatCard',
  component: StatCard,
  args: { label: 'Recorded capital', value: '$12,500.50' },
  argTypes: { deltaTone: { control: 'select', options: ['positive', 'negative', 'neutral'] } },
  decorators: [
    (Story) => (
      <div className="max-w-xs">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof StatCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithIconAndDelta: Story = {
  args: {
    icon: <Wallet className="size-4" aria-hidden="true" />,
    delta: '+$250.00 this month',
    deltaTone: 'positive',
  },
};

export const NegativeDelta: Story = {
  args: { delta: '-$80.00 this month', deltaTone: 'negative' },
};

export const Unavailable: Story = { args: { value: 'Unavailable', delta: 'Not yet reconciled' } };

export const Grid: Story = {
  decorators: [
    (Story) => (
      <div className="max-w-3xl">
        <Story />
      </div>
    ),
  ],
  render: () => (
    <div className="grid gap-3 sm:grid-cols-3">
      <StatCard label="Recorded capital" value="$12,500.50" delta="Fixture value" />
      <StatCard label="Pending deposits" value="Pending" delta="Awaiting provider evidence" />
      <StatCard label="Positions" value="Unavailable" delta="Unknown is not zero" />
    </div>
  ),
};
