export default {
  distDir: process.env.HRM_MANAGED_SERVER === '1' ? '.next/managed' : '.next',
  devIndicators: false,
  allowedDevOrigins: ['127.0.0.1', '[::1]'],
};
