import Link from "next/link";
import type { Metadata } from "next";
import { Navbar } from "@/components/Navbar";

export const metadata: Metadata = {
  title: "Page Not Found",
  description: "The page you requested is not on our menu.",
  robots: { index: false, follow: true },
};

export default function NotFound() {
  return (
    <div className="min-h-screen text-[#231811]">
      <Navbar />
      <main className="mx-auto flex max-w-xl flex-col items-center px-4 py-24 text-center">
        <div
          aria-hidden="true"
          className="anim-float inline-flex h-20 w-20 items-center justify-center rounded-3xl bg-amber-100 text-4xl shadow-sm"
        >
          🍽️
        </div>
        <p className="mt-6 text-xs font-bold uppercase tracking-widest text-orange-600">
          Error 404
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#231811]">
          This dish isn&apos;t on our menu
        </h1>
        <p className="mt-3 text-sm text-[#76604e]">
          The page you tried to open may have moved or doesn&apos;t exist. Head back to the kitchen to order something fresh.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/"
            className="rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 px-5 py-2.5 text-sm font-semibold text-white shadow-md transition hover:brightness-105"
          >
            Back to Order Portal
          </Link>
          <Link
            href="/orders"
            className="rounded-xl border border-[#e3d1ba] bg-white px-5 py-2.5 text-sm font-medium text-[#231811] hover:bg-amber-50"
          >
            View Order History
          </Link>
          <Link
            href="/profile"
            className="rounded-xl border border-[#e3d1ba] bg-white px-5 py-2.5 text-sm font-medium text-[#231811] hover:bg-amber-50"
          >
            Safety Profile
          </Link>
        </div>
      </main>
    </div>
  );
}
