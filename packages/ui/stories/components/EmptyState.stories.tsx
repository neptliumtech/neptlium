import type { Meta, StoryObj } from '@storybook/react-vite';
import { Inbox } from 'lucide-react';
import { Button, Card, EmptyState } from '../../src';

const meta = {
  title: 'Components/EmptyState',
  component: EmptyState,
  args: {
    title: 'No activity recorded',
    description: 'Deposits, investments and transfers appear here once Neptlium records them.',
  },
  decorators: [
    (Story) => (
      <Card className="max-w-xl">
        <Story />
      </Card>
    ),
  ],
} satisfies Meta<typeof EmptyState>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithIconAndAction: Story = {
  args: {
    icon: <Inbox className="size-5" aria-hidden="true" />,
    action: (
      <Button size="sm" variant="secondary">
        View settings
      </Button>
    ),
  },
};

export const TitleOnly: Story = { render: () => <EmptyState title="Nothing to review" /> };
