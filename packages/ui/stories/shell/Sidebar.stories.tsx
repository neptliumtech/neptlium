import type { Meta, StoryObj } from '@storybook/react-vite';
import { Sidebar } from '../../src';
import { primaryNavItems, secondaryNavItems } from '../fixtures';

/** Sidebar labels appear at the xl breakpoint (220px rail); below it the 64px rail shows icons only. */
const meta = {
  title: 'Shell/Sidebar',
  component: Sidebar,
  args: { items: primaryNavItems },
  parameters: { layout: 'fullscreen', pathname: '/dashboard' },
  decorators: [
    (Story) => (
      <aside className="min-h-screen w-[64px] border-r border-sidebar-border-hairline bg-sidebar px-2 py-3 xl:w-[220px]">
        <Story />
      </aside>
    ),
  ],
} satisfies Meta<typeof Sidebar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Expanded: Story = {
  globals: { viewport: { value: 'desktop1440', isRotated: false } },
};

export const Rail: Story = {
  globals: { viewport: { value: 'rail1024', isRotated: false } },
};

export const NestedActiveRoute: Story = {
  parameters: { pathname: '/dashboard/capital/deposit' },
  globals: { viewport: { value: 'desktop1440', isRotated: false } },
};

export const AccountGroup: Story = {
  args: { items: secondaryNavItems },
  parameters: { pathname: '/dashboard/settings' },
  globals: { viewport: { value: 'desktop1440', isRotated: false } },
};
