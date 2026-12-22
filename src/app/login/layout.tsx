import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/Breadcrumbs";

export const metadata: Metadata = {
  title: "Sign In",
  description: "Sign in to Twiggy Genie to order allergen-safe meals and view your saved order history.",
  alternates: { canonical: "/login" },
};

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <div className="mx-auto max-w-md px-4">
        <Breadcrumbs items={[{ label: "Order Food", href: "/" }, { label: "Sign In" }]} />
      </div>
    </>
  );
}
