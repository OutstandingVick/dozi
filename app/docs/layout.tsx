import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Sidebar } from "@/components/docs/Sidebar";
import { Topbar } from "@/components/docs/Topbar";
import { NavBar } from "@/components/ui/NavBar";

export const metadata: Metadata = {
  title: { default: "Dozi Docs", template: "%s · Dozi Docs" },
  description: "How Dozi turns dollar orders into naira payouts for suppliers, on Celo.",
};

export default function DocsLayout({ children }: { children: ReactNode }) {
  return (
    <div className="dz-docs min-h-[100svh] w-full bg-paper font-sans text-ink">
      <div className="bg-ink pb-3">
        <NavBar sticky={false} />
      </div>
      <div className="flex w-full">
        <Sidebar />
        <div className="min-w-0 flex-1 overflow-x-clip">
          <Topbar />
          <main className="mx-auto w-full max-w-[720px] px-5 pb-32 sm:px-10">{children}</main>
        </div>
      </div>
    </div>
  );
}
