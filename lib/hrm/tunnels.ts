import type { HrmState } from './model.ts';
import { addCandidateToFunnel } from './transfer.ts';

export function outgoingTunnels(state: HrmState, sourceFunnelId: string) {
  return state.funnels.flatMap(owner => (owner.graph?.tunnels ?? []).filter(tunnel => (tunnel.sourceFunnelId ?? owner.id) === sourceFunnelId));
}

/** A tunnel is a route; only an explicit HR action or configured automation executes a transfer. */
export function transferViaTunnel(state: HrmState, funnelId: string, tunnelId: string, leadId: number) {
  const funnel = state.funnels.find(item => item.id === funnelId);
  const tunnel = funnel?.graph?.tunnels?.find(item => item.id === tunnelId);
  if (!tunnel) throw new Error('Туннель удалён. Откройте актуальную схему.');
  const lead = state.leads[leadId];
  if (!lead || lead.funnelId !== (tunnel.sourceFunnelId ?? funnelId) || lead.stageId !== tunnel.sourceStageId) throw new Error('Лид больше не находится на исходном этапе туннеля.');
  return addCandidateToFunnel(state, lead.candidateId, tunnel.targetFunnelId, {
    confirmed: true, stageId: tunnel.targetStageId, expectedSourceLeadId: lead.id,
    expectedSourceStageId: tunnel.sourceStageId, comment: 'Передан HR по туннелю',
  });
}
