import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'cdn.sanity.io',
        pathname: '/images/**',
      },
    ],
  },
  async redirects() {
    return [
      {
        source: '/work/jlo-capital-records-pitch',
        destination: '/work/jlo-capitol-records-pitch',
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
