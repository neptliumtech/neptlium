import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { CommandPalette } from '../../src';
import { commandItems } from '../fixtures';

/** The palette only navigates to existing routes; a destination never implies a live capability. */
const meta = {
  title: 'Shell/CommandPalette',
  component: CommandPalette,
  args: { items: commandItems },
  decorators: [
    (Story) => (
      <div className="min-h-[34rem]">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof CommandPalette>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Trigger: Story = {};

export const Open: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Search and jump to a page' }));
    await expect(
      within(document.body).getByRole('dialog', { name: 'Search and jump to a page' }),
    ).toBeVisible();
  },
};

export const Filtered: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Search and jump to a page' }));
    await userEvent.type(within(document.body).getByRole('combobox'), 'theme');
    await expect(within(document.body).getByRole('option', { name: /Appearance/ })).toBeVisible();
  },
};

export const NoMatches: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Search and jump to a page' }));
    await userEvent.type(within(document.body).getByRole('combobox'), 'transfer');
    await expect(within(document.body).getByText('No matching pages')).toBeVisible();
  },
};
