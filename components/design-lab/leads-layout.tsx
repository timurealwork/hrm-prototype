import type { ReactNode } from 'react';
import './styles.css';
export function LeadsLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-full min-h-0 min-w-0 flex-1 flex-col">
      <div className="alabuga-lab flex h-full min-h-0 min-w-0 flex-1 flex-col">{children}</div>
    </div>
  );
}
