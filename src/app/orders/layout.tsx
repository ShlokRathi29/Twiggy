import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/Breadcrumbs";

export const metadata: Metadata = {
  title: "Order History",
  description: "Track live kitchen preparation stages, review saved past orders, and reorder your favorite safe meals in one click.",
  alternates: { canonical: "/orders" },
  robots: { index: false, follow: true },
};

export default function OrdersLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <div className="mx-auto max-w-4xl px-4">
        <Breadcrumbs items={[{ label: "Order Food", href: "/" }, { label: "Order History" }]} />
      </div>
    </>
  );
}
