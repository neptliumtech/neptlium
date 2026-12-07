import type { Meta, StoryObj } from '@storybook/react-vite';
import { ArrowRight } from 'lucide-react';
import { Button } from '../../src';

const variants = [
  'primary',
  'secondary',
  'outline',
  'ghost',
  'soft',
  'destructive',
  'success',
  'warning',
] as const;
const sizes = ['sm', 'md', 'lg'] as const;

const meta = {
  title: 'Components/Button',
  component: Button,
  args: { children: 'Continue', variant: 'primary', size: 'md' },
  argTypes: {
    variant: { control: 'select', options: [...variants, 'accent', 'cta'] },
    size: { control: 'select', options: [...sizes, 'icon'] },
  },
} satisfies Meta<typeof Button>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Variants: Story = {
  render: () => (
    <div className="flex flex-wrap gap-3">
      {variants.map((variant) => (
        <Button key={variant} variant={variant}>
          {variant[0]!.toUpperCase() + variant.slice(1)}
        </Button>
      ))}
    </div>
  ),
};

export const Sizes: Story = {
  render: () => (
    <div className="flex flex-wrap items-center gap-3">
      {sizes.map((size) => (
        <Button key={size} size={size}>
          Size {size}
        </Button>
      ))}
      <Button size="icon" variant="secondary" aria-label="Next">
        <ArrowRight className="size-4" aria-hidden="true" />
      </Button>
    </div>
  ),
};

export const States: Story = {
  render: () => (
    <div className="flex flex-wrap gap-3">
      <Button loading>Submitting</Button>
      <Button disabled>Unavailable</Button>
      <Button variant="secondary" disabled>
        Disabled secondary
      </Button>
    </div>
  ),
};

export const AsLink: Story = {
  args: { href: '/dashboard/settings', children: 'Open settings', variant: 'outline' },
};
