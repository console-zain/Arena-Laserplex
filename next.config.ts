import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async rewrites() {
    if (process.env.ARENA_SERVER_DEMO === "1") return [];
    return {
      beforeFiles: [
        { source: "/", destination: "/portfolio-demo" },
        {
          source: "/:section(admin|booking|movies|movies-now-playing|movies-coming-soon|news|event|my-account|my-account-2|login|register|contact)/:rest*",
          destination: "/portfolio-demo/:section/:rest*",
        },
      ],
    };
  },
};

export default nextConfig;
