/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // NEXT_DIST_DIR lets a production build run next to `npm run dev`
  // without the two overwriting each other's .next folder.
  distDir: process.env.NEXT_DIST_DIR || '.next',
  webpack: (config) => {
    // pdf.js only needs the `canvas` package under Node; the PDF tools run
    // it in the browser.
    config.resolve.alias.canvas = false;
    return config;
  },
};

module.exports = nextConfig;
