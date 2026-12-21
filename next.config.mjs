/** @type {import('next').NextConfig} */
const nextConfig = {
  // instrumentation.ts: stores server errors for the daily health report (lib/ops.ts).
  experimental: { instrumentationHook: true },
  images: {
    unoptimized: true,
  },
  // Pictures under /public/media never change at the same name: cache for a year.
  async headers() {
    return [
      {
        source: '/media/:path*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
    ];
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
};

export default nextConfig;
