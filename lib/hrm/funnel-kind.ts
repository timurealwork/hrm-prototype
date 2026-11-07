import type { FunnelConfig } from './model.ts';

export function isEmploymentFunnel(funnel?: FunnelConfig) {
  return !!funnel && (funnel.kind === 'employment' || funnel.id === 'employment' || funnel.id === funnel.programId + ':employment');
}
