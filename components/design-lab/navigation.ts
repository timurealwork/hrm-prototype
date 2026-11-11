export const HRM_HOME = '/';
export const LAB_LEADS = '/crud';
export const LAB_FUNNELS = '/funnels';
export const LAB_AUTOMATIONS = '/automation';
export const funnelEditorHref = (id: string) => `${LAB_FUNNELS}/${encodeURIComponent(id)}/editor`;
export const automationEditorHref = (funnelId: string, processId?: string) =>
  `${LAB_AUTOMATIONS}/${encodeURIComponent(funnelId)}${processId ? `?process=${encodeURIComponent(processId)}` : ''}`;
