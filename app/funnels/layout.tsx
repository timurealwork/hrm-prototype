import type { ReactNode } from 'react';
import ProtoLayout from '../proto/layout';
import FunnelsLayout from '../proto/voronki/crud-voronok/hr/layout';

export { metadata } from '../proto/layout';

export default function Layout({ children }: { children: ReactNode }) {
  return <ProtoLayout><FunnelsLayout>{children}</FunnelsLayout></ProtoLayout>;
}
