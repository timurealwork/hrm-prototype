import nextConstants from 'next/constants.js';

export default phase => ({
  distDir: process.env.VERCEL ? '.next' : [nextConstants.PHASE_PRODUCTION_BUILD, nextConstants.PHASE_PRODUCTION_SERVER].includes(phase)
    ? '.next/production'
    : process.env.HRM_MANAGED_SERVER === '1' ? '.next/managed' : '.next/dev-server',
  devIndicators: false,
  allowedDevOrigins: ['127.0.0.1', '[::1]'],
  async redirects() {
    return [
      { source: '/vacancies/templates', destination: '/message-templates', permanent: false },
      { source: '/funnels/:funnelId/automations', destination: '/automation/:funnelId', permanent: false },
      { source: '/proto/voronki/crud-voronok/hr/:funnelId/automations', destination: '/automation/:funnelId', permanent: false },
    ];
  },
  async rewrites() {
    return [
      { source: '/crud', destination: '/proto/lidy/crud-lidov/hr' },
      { source: '/funnels', destination: '/proto/voronki/crud-voronok/hr' },
      { source: '/funnels/:funnelId/editor', destination: '/proto/voronki/crud-voronok/hr/:funnelId/editor' },
    ];
  },
});
