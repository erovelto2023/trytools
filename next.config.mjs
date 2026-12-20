/** @type {import('next').NextConfig} */
const nextConfig = {
  /* Dev only: let the preview load chunks from both loopback names. */
  allowedDevOrigins: ["127.0.0.1", "localhost"],
  async rewrites() {
    /* The built studio lives in public/studio, so its index page answers at /studio. */
    return [
      { source: "/studio", destination: "/studio/index.html" },
      { source: "/studio/", destination: "/studio/index.html" },
    ];
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "**" },
    ],
  },
};

export default nextConfig;
