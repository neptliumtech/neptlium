import type { Meta, StoryObj } from '@storybook/react-vite';
import { Field, FieldError, FieldHint, Input, Label, Textarea } from '../../src';

const meta = {
  title: 'Components/Field',
  component: Field,
  args: { children: null },
  decorators: [
    (Story) => (
      <div className="max-w-sm">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Field>;

export default meta;
type Story = StoryObj<typeof meta>;

export const TextInput: Story = {
  render: () => (
    <Field>
      <Label htmlFor="field-name">Legal name</Label>
      <Input id="field-name" placeholder="As shown on your ID" aria-describedby="field-name-hint" />
      <FieldHint id="field-name-hint">Used for identity verification only.</FieldHint>
    </Field>
  ),
};

export const WithError: Story = {
  render: () => (
    <Field>
      <Label htmlFor="field-email">Email</Label>
      <Input
        id="field-email"
        type="email"
        defaultValue="avery@"
        aria-invalid="true"
        aria-describedby="field-email-error"
      />
      <FieldError id="field-email-error">Enter a complete email address.</FieldError>
    </Field>
  ),
};

export const Password: Story = {
  render: () => (
    <Field>
      <Label htmlFor="field-password">Password</Label>
      <Input
        id="field-password"
        type="password"
        defaultValue="correct horse"
        autoComplete="new-password"
      />
    </Field>
  ),
};

export const Disabled: Story = {
  render: () => (
    <Field>
      <Label htmlFor="field-disabled">Account number</Label>
      <Input id="field-disabled" disabled placeholder="Not available" />
    </Field>
  ),
};

export const Multiline: Story = {
  render: () => (
    <Field>
      <Label htmlFor="field-note">Note to support</Label>
      <Textarea id="field-note" placeholder="Describe what you need help with" />
    </Field>
  ),
};
