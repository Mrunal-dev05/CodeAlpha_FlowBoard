/** @type {import('next').NextConfig} */
const rawApiOrigin = process.env.FLOWBOARD_API_ORIGIN?.trim();
let apiOrigin = "";
if (rawApiOrigin) {
  const parsed = new URL(rawApiOrigin);
  if (process.env.NODE_ENV === "production" && parsed.protocol !== "https:") throw new Error("FLOWBOARD_API_ORIGIN must use HTTPS in production.");
  if (parsed.pathname !== "/" || parsed.search || parsed.hash) throw new Error("FLOWBOARD_API_ORIGIN must be an origin only, without a path or query.");
  apiOrigin = parsed.origin;
}
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ["@flowboard/shared"],
  async rewrites() {
    if (!apiOrigin) return [];
    return { beforeFiles: [
      { source: "/api/:path*", destination: apiOrigin + "/api/:path*" },
      { source: "/socket.io", destination: apiOrigin + "/socket.io" },
      { source: "/socket.io/:path*", destination: apiOrigin + "/socket.io/:path*" }
    ], afterFiles: [], fallback: [] };
  }
};
export default nextConfig;
