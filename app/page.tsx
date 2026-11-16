import { redirect } from 'next/navigation';
import { LAB_LEADS } from '@/components/design-lab/navigation';

export default function Home() {
  redirect(LAB_LEADS);
}
