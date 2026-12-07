import type { Meta, StoryObj } from '@storybook/react-vite';
import { Badge, StatusChip, type Status } from '../../src';

const tones = ['neutral', 'primary', 'success', 'warning', 'danger', 'info'] as const;
const statuses: readonly Status[] = [
  'pending',
  'processing',
  'completed',
  'failed',
  'active',
  'inactive',
  'healthy',
  'critical',
  'operational',
  'paused',
  'archived',
];

const meta = {
  title: 'Components/Badge',
  component: Badge,
  args: { children: 'Badge', tone: 'neutral' },
  argTypes: { tone: { control: 'select', options: tones } },
} satisfies Meta<typeof Badge>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Tones: Story = {
  render: () => (
    <div className="flex flex-wrap gap-2">
      {tones.map((tone) => (
        <Badge key={tone} tone={tone}>
          {tone}
        </Badge>
      ))}
    </div>
  ),
};

export const StatusChips: Story = {
  render: () => (
    <div className="flex flex-wrap gap-2">
      {statuses.map((status) => (
        <StatusChip key={status} status={status} />
      ))}
    </div>
  ),
};
