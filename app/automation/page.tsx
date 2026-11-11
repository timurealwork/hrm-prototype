import { redirect } from 'next/navigation';
import { LAB_FUNNELS } from '@/components/design-lab/navigation';

export default function Page() {
  redirect(LAB_FUNNELS);
}
