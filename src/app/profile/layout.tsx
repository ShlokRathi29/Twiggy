import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/Breadcrumbs";

export const metadata: Metadata = {
  title: "Safety Profile & Diet Preferences",
  description: "Manage your diet type, saved allergen shield, city, budget, and optional external assistant keys.",
  alternates: { canonical: "/profile" },
  robots: { index: false, follow: true },
};

export default function ProfileLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <div className="mx-auto max-w-3xl px-4">
        <Breadcrumbs items={[{ label: "Order Food", href: "/" }, { label: "Safety Profile" }]} />
      </div>
    </>
  );
}
