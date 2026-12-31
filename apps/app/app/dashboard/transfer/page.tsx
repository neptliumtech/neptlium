import { redirect } from 'next/navigation';

export default function TransferRoute() {
  redirect('/dashboard/capital-account#movement');
}
