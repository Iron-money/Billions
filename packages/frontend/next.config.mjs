/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Needed because @stellar/freighter-api uses ES modules internally
  transpilePackages: ['@stellar/freighter-api'],
};

export default nextConfig;
