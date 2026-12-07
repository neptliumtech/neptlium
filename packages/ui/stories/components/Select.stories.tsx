import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { Label, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../src';

function CurrencySelect({ defaultValue }: { readonly defaultValue?: string }) {
  return (
    <div className="max-w-xs space-y-2">
      <Label id="select-currency-label">Reporting currency</Label>
      <Select {...(defaultValue ? { defaultValue } : {})}>
        <SelectTrigger aria-labelledby="select-currency-label">
          <SelectValue placeholder="Choose a currency" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="USD">US dollar</SelectItem>
          <SelectItem value="EUR">Euro</SelectItem>
          <SelectItem value="GBP">British pound</SelectItem>
        </SelectContent>
      </Select>
    </div>
  );
}

const meta = {
  title: 'Components/Select',
  component: Select,
  render: () => <CurrencySelect />,
  decorators: [
    (Story) => (
      <div className="min-h-64">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Select>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Placeholder: Story = {};

export const WithValue: Story = { render: () => <CurrencySelect defaultValue="EUR" /> };

export const Open: Story = {
  render: () => <CurrencySelect defaultValue="USD" />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('combobox'));
    await expect(within(document.body).getByRole('listbox')).toBeVisible();
  },
};
