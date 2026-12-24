import type { ReactNode } from "react";
import { DemoStoreProvider } from "@/components/demo/demo-store-provider";
import "@/styles/admin-v4.css";

export default function PortfolioDemoLayout({ children }: { children: ReactNode }) {
  return <DemoStoreProvider>{children}</DemoStoreProvider>;
}
