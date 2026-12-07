import type { Meta, StoryObj } from '@storybook/react-vite';
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '../../src';

const meta = {
  title: 'Components/Card',
  component: Card,
  args: { elevation: 'raised' },
  argTypes: { elevation: { control: 'select', options: ['flat', 'raised', 'floating'] } },
  render: (args) => (
    <Card {...args} className="max-w-md">
      <CardHeader>
        <CardTitle>Funding source</CardTitle>
        <CardDescription>
          Link a bank account to add funds when funding is available.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <p className="text-body-sm text-text-muted">No funding source linked.</p>
      </CardContent>
      <CardFooter>
        <Button size="sm" variant="secondary">
          Review options
        </Button>
      </CardFooter>
    </Card>
  ),
} satisfies Meta<typeof Card>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Raised: Story = {};
export const Flat: Story = { args: { elevation: 'flat' } };
export const Floating: Story = { args: { elevation: 'floating' } };
