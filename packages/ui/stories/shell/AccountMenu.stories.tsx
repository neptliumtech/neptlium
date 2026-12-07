import type { Meta, StoryObj } from '@storybook/react-vite';
import { LogOut } from 'lucide-react';
import { expect, userEvent, within } from 'storybook/test';
import { AccountMenu } from '../../src';
import { accountLinks, sampleAccount } from '../fixtures';

const signOut = (
  <button
    type="button"
    className="flex min-h-11 w-full items-center gap-3 rounded-md px-2 text-[14px] text-text-secondary hover:bg-surface-2 hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
  >
    <LogOut className="size-4 text-text-muted" aria-hidden="true" />
    Sign out
  </button>
);

const meta = {
  title: 'Shell/AccountMenu',
  component: AccountMenu,
  args: {
    ...sampleAccount,
    links: accountLinks,
    footer: signOut,
    triggerLabel: 'Account and settings',
  },
  decorators: [
    (Story) => (
      <div className="flex min-h-[26rem] items-start justify-end">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof AccountMenu>;

export default meta;
type Story = StoryObj<typeof meta>;

const openMenu: Story['play'] = async ({ canvasElement }) => {
  const canvas = within(canvasElement);
  const trigger = canvas.getByRole('button', { name: 'Account and settings' });
  await userEvent.click(trigger);
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
};

export const Closed: Story = {};

export const Open: Story = { play: openMenu };

export const EmailOnlyIdentity: Story = {
  args: { name: 'avery@example.com', email: 'avery@example.com' },
  play: openMenu,
};
