import type { Meta, StoryObj } from '@storybook/react-vite';
import { Checkbox, Label } from '../../src';

const meta = {
  title: 'Components/Checkbox',
  component: Checkbox,
  render: (args) => (
    <div className="flex items-center gap-3">
      <Checkbox id="checkbox-story" {...args} />
      <Label htmlFor="checkbox-story" className="text-text-primary">
        I have read the account terms
      </Label>
    </div>
  ),
} satisfies Meta<typeof Checkbox>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Unchecked: Story = {};
export const Checked: Story = { args: { defaultChecked: true } };
export const Disabled: Story = { args: { disabled: true } };
export const DisabledChecked: Story = { args: { disabled: true, defaultChecked: true } };
