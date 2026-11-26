import { redirect } from 'next/navigation';
import { LAB_MESSAGE_TEMPLATES } from '@/components/design-lab/navigation';

export default function Page() {
  redirect(LAB_MESSAGE_TEMPLATES);
}
