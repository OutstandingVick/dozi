import { Suspense, type ReactNode } from "react";
import { NavBar } from "@/components/ui/NavBar";
import { Sidebar } from "@/components/app/Sidebar";

export const metadata = { title: "Dozi · App", description: "Take orders in USD₮, pay suppliers in naira." };

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-[100svh] bg-ink text-paper">
      <div className="pb-6">
        <NavBar />
      </div>
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 pb-16 sm:px-6 lg:flex-row">
        <Suspense fallback={<div className="lg:w-56 lg:shrink-0" />}>
          <Sidebar />
        </Suspense>
        <main className="min-w-0 flex-1">
          {/* Pages read live data and the clock; stream them instead of prerendering. */}
          <Suspense fallback={<p className="text-sm text-paper/60">Loading…</p>}>{children}</Suspense>
        </main>
      </div>
    </div>
  );
}
