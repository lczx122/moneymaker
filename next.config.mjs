/** @type {import('next').NextConfig} */
const nextConfig = {
  serverExternalPackages: ['@resvg/resvg-js'],
  outputFileTracingIncludes: {
    '/api/og': ['./assets/fonts/**/*'],
  },
};

export default nextConfig;
