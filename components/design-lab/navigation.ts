export const LAB_LEADS = '/proto/lidy/crud-lidov/hr';
export const LAB_FUNNELS = '/proto/voronki/crud-voronok/hr';
export const funnelEditorHref = (id: string) => `${LAB_FUNNELS}/${encodeURIComponent(id)}/editor`;
export const funnelAutomationsHref = (id: string) => `${LAB_FUNNELS}/${encodeURIComponent(id)}/automations`;
