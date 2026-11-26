
import nextConstants from 'next/constants.js';

const pages = process.env.GITHUB_PAGES === '1';
const editor = '/funnels/editor?funnel=:funnelId';

export default phase => ({
  distDir: process.env.VERCEL || pages ? '.next' : [nextConstants.PHASE_PRODUCTION_BUILD, nextConstants.PHASE_PRODUCTION_SERVER].includes(phase)
    ? '.next/production'
    : process.env.HRM_MANAGED_SERVER === '1' ? '.next/managed' : '.next/dev-server',
  devIndicators: false,
  allowedDevOrigins: ['127.0.0.1', '[::1]'],
  ...(pages ? {
    output: 'export',
    trailingSlash: true,
    images: { unoptimized: true },
  } : {
    async redirects() {
      return [
        { source: '/vacancies/templates', destination: '/message-templates', permanent: false },
        { source: '/vacancies/:id', destination: '/vacancies?id=:id', permanent: false },
        { source: '/requests/list/:id', destination: '/requests/list?id=:id', permanent: false },
        { source: '/automation/:funnelId', destination: `${editor}&tab=automation`, permanent: false },
        { source: '/funnels/:funnelId/automations', destination: `${editor}&tab=automation`, permanent: false },
        { source: '/funnels/:funnelId/editor', destination: editor, permanent: false },
        { source: '/proto/voronki/crud-voronok/hr/:funnelId/automations', destination: `${editor}&tab=automation`, permanent: false },
        { source: '/proto/voronki/crud-voronok/hr/:funnelId/editor', destination: editor, permanent: false },
      ];
    },
  }),
});
