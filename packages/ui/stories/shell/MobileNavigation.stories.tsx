import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { shellModes } from '../../.storybook/modes';
import { AccountMenu, MobileNavigation } from '../../src';
import { accountLinks, mobilePrimaryNavItems, sampleAccount, secondaryNavItems } from '../fixtures';

const meta = {
  title: 'Shell/MobileNavigation',
  component: MobileNavigation,
  args: {
    primaryItems: mobilePrimaryNavItems,
    secondaryItems: secondaryNavItems,
    profile: <AccountMenu {...sampleAccount} links={accountLinks} />,
  },
  parameters: { layout: 'fullscreen', pathname: '/dashboard', chromatic: { modes: shellModes } },
  globals: { viewport: { value: 'mobile390', isRotated: false } },
  decorators: [
    (Story) => (
      <div className="min-h-screen">
        <header className="sticky top-0 z-30 h-[56px] border-b border-border-hairline bg-surface-1">
          <Story />
        </header>
      </div>
    ),
  ],
} satisfies Meta<typeof MobileNavigation>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const ActivityRoute: Story = {
  parameters: { pathname: '/dashboard/activity' },
};

export const DrawerOpen: Story = {
  parameters: { pathname: '/dashboard/settings' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Open workspace navigation' }));
    await expect(canvas.getByRole('dialog', { name: 'Workspace navigation' })).toBeVisible();
  },
};
