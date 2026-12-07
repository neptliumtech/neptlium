import type { Meta, StoryObj } from '@storybook/react-vite';
import { Stepper } from '../../src';

const steps = [
  { key: 'profile', label: 'Profile' },
  { key: 'identity', label: 'Identity' },
  { key: 'funding', label: 'Funding' },
  { key: 'review', label: 'Review' },
] as const;

const meta = {
  title: 'Components/Stepper',
  component: Stepper,
  args: { steps, currentStepKey: 'identity', completedStepKeys: ['profile'] },
  decorators: [
    (Story) => (
      <div className="max-w-xl">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Stepper>;

export default meta;
type Story = StoryObj<typeof meta>;

export const InProgress: Story = {};
export const NotStarted: Story = { args: { currentStepKey: 'profile', completedStepKeys: [] } };
export const FinalStep: Story = {
  args: { currentStepKey: 'review', completedStepKeys: ['profile', 'identity', 'funding'] },
};
