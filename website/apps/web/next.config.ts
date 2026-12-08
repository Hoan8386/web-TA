import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@vocab/shared'],
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
