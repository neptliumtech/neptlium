import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { Landmark, Wallet } from 'lucide-react';
import { Label, OptionCard, RadioGroup, RadioGroupItem } from '../../src';

const meta = {
  title: 'Components/RadioGroup',
  component: RadioGroup,
} satisfies Meta<typeof RadioGroup>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Basic: Story = {
  render: () => (
    <RadioGroup defaultValue="monthly" aria-label="Statement frequency">
      {[
        ['monthly', 'Monthly'],
        ['quarterly', 'Quarterly'],
        ['annual', 'Annually'],
      ].map(([value, label]) => (
        <div key={value} className="flex items-center gap-3">
          <RadioGroupItem id={`radio-${value}`} value={value!} />
          <Label htmlFor={`radio-${value}`} className="text-text-primary">
            {label}
          </Label>
        </div>
      ))}
    </RadioGroup>
  ),
};

function OptionCards() {
  const [value, setValue] = useState('bank');
  return (
    <RadioGroup
      value={value}
      onValueChange={setValue}
      aria-label="Funding method"
      className="max-w-md"
    >
      <OptionCard
        value="bank"
        label="Bank account"
        description="Shown when the funding provider is configured and live."
        selected={value === 'bank'}
        icon={<Landmark className="size-5" />}
      />
      <OptionCard
        value="wallet"
        label="Digital wallet"
        description="Planned. Not available until enabled."
        selected={value === 'wallet'}
        icon={<Wallet className="size-5" />}
      />
    </RadioGroup>
  );
}

export const WithOptionCards: Story = { render: () => <OptionCards /> };
