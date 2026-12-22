import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/Breadcrumbs";

export const metadata: Metadata = {
  title: "Admin Command Kitchen",
  description: "Internal operations dashboard for aggregate orders, revenue, peak hours, and unmet demand.",
  alternates: { canonical: "/admin" },
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <div className="mx-auto max-w-6xl px-4">
        <Breadcrumbs items={[{ label: "Order Food", href: "/" }, { label: "Admin Kitchen" }]} />
      </div>
    </>
  );
}
