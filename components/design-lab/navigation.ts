export const LAB_LEADS = '/crud';
export const LAB_FUNNELS = '/funnels';
export const LAB_AUTOMATIONS = '/automation';
export const LAB_REQUESTS = '/requests';
export const LAB_VACANCIES = '/vacancies';
export const LAB_MESSAGE_TEMPLATES = '/message-templates';
export const LAB_PROFILE = '/profile';
export const LAB_FUNNEL_EDITOR = `${LAB_FUNNELS}/editor`;
export const isBuilderRoute = (pathname: string) => /^\/funnels\/editor\/?$/.test(pathname);
export const funnelEditorHref = (id: string) => `${LAB_FUNNEL_EDITOR}?funnel=${encodeURIComponent(id)}`;
export const funnelLeadsHref = (id: string) => `${LAB_LEADS}?funnel=${encodeURIComponent(id)}`;
export const automationEditorHref = (funnelId: string, processId?: string) =>
  `${funnelEditorHref(funnelId)}&tab=automation${processId ? `&process=${encodeURIComponent(processId)}` : ''}`;
export const vacancyHref = (id: string) => `${LAB_VACANCIES}?id=${encodeURIComponent(id)}`;
export const requestHref = (id: string) => `${LAB_REQUESTS}/list?id=${encodeURIComponent(id)}`;
