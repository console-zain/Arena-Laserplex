import type { Metadata } from "next";
import { PortfolioDemo } from "@/components/demo/portfolio-demo";

export const dynamic = "force-dynamic";

export async function generateMetadata(
  { params }: { params: Promise<{ route?: string[] }> },
): Promise<Metadata> {
  const { route = [] } = await params;
  if (route[0] === "admin" || route[0] === "booking" || route[0] === "my-account") {
    return { robots: { index: false, follow: false } };
  }
  return {
    title: route.length ? "Portfolio demo" : "Movies & Showtimes",
    description: "Explore the Arena Laserplex portfolio demo and book a test ticket.",
  };
}

export default async function PortfolioDemoPage(
  { params }: { params: Promise<{ route?: string[] }> },
) {
  const { route = [] } = await params;
  return <PortfolioDemo route={route} day={new Date().toISOString().slice(0, 10)} />;
}
