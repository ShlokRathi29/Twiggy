import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/Breadcrumbs";

export const metadata: Metadata = {
  title: "Create Food Profile",
  description: "Create a free Twiggy Genie account with your diet preference, city, budget, and allergen shield.",
  alternates: { canonical: "/signup" },
};

export default function SignupLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <div className="mx-auto max-w-md px-4">
        <Breadcrumbs items={[{ label: "Order Food", href: "/" }, { label: "Sign Up" }]} />
      </div>
    </>
  );
}
