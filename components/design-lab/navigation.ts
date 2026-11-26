export const LAB_LEADS = '/crud';
export const LAB_FUNNELS = '/funnels';
export const LAB_AUTOMATIONS = '/automation';
export const LAB_REQUESTS = '/requests';
export const LAB_VACANCIES = '/vacancies';
export const LAB_MESSAGE_TEMPLATES = '/message-templates';
export const LAB_PROFILE = '/profile';
export const isBuilderRoute = (pathname: string) =>
  /^\/automation\/[^/]+\/?$/.test(pathname) ||
  /^\/(?:funnels|proto\/voronki\/crud-voronok\/hr)\/[^/]+\/(?:editor|automations)\/?$/.test(pathname);
export const funnelEditorHref = (id: string) => `${LAB_FUNNELS}/${encodeURIComponent(id)}/editor`;
export const funnelLeadsHref = (id: string) => `${LAB_LEADS}?funnel=${encodeURIComponent(id)}`;
export const automationEditorHref = (funnelId: string, processId?: string) =>
  `${funnelEditorHref(funnelId)}?tab=automation${processId ? `&process=${encodeURIComponent(processId)}` : ''}`;
