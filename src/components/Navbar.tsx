"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function Navbar() {
  const pathname = usePathname();
  const isAdmin = pathname.startsWith("/admin") || pathname.startsWith("/insights");

  const customerLinks = [
    { href: "/", label: "Order", icon: "🍜" },
    { href: "/orders", label: "Order History", icon: "🛵" },
    { href: "/profile", label: "Profile", icon: "🛡️" },
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-[#efe1cf] bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
        <Link href={isAdmin ? "/admin" : "/"} className="flex items-center gap-2.5 group">
          <span className="anim-float inline-flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 text-lg shadow-md shadow-orange-200 transition group-hover:scale-105">
            {isAdmin ? "👨‍🍳" : "🍲"}
          </span>
          <div className="leading-tight">
            <div className="flex items-center gap-2 font-bold tracking-tight text-[#231811]">
              Twiggy Genie
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                  isAdmin
                    ? "bg-orange-100 text-orange-700 border border-orange-200"
                    : "bg-amber-100 text-amber-800 border border-amber-200"
                }`}
              >
                {isAdmin ? "Admin" : "Customer"}
              </span>
            </div>
            <div className="hidden text-[11px] text-[#76604e] sm:block">
              {isAdmin ? "Kitchen operations & revenue insights" : "Safe, smart food ordering"}
            </div>
          </div>
        </Link>

        <div className="flex items-center gap-2">
          {!isAdmin && (
            <nav className="hidden items-center gap-1 text-sm sm:flex">
              {customerLinks.map((l) => {
                const active = pathname === l.href;
                return (
                  <Link
                    key={l.href}
                    href={l.href}
                    className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium transition ${
                      active
                        ? "bg-amber-100 text-amber-900 border border-amber-200"
                        : "text-[#76604e] hover:bg-amber-50 hover:text-[#231811]"
                    }`}
                  >
                    <span>{l.icon}</span>
                    <span>{l.label}</span>
                  </Link>
                );
              })}
            </nav>
          )}

          {/* Portal Switcher */}
          <div className="flex items-center rounded-xl border border-[#efe1cf] bg-[#fff5e8] p-0.5 text-xs">
            <Link
              href="/"
              className={`rounded-lg px-2.5 py-1.5 font-semibold transition ${
                !isAdmin
                  ? "bg-gradient-to-r from-amber-400 to-orange-500 text-white shadow-sm"
                  : "text-[#76604e] hover:text-[#231811]"
              }`}
            >
              🍽️ Customer
            </Link>
            <Link
              href="/admin"
              className={`rounded-lg px-2.5 py-1.5 font-semibold transition ${
                isAdmin
                  ? "bg-gradient-to-r from-orange-500 to-amber-500 text-white shadow-sm"
                  : "text-[#76604e] hover:text-[#231811]"
              }`}
            >
              📊 Admin
            </Link>
          </div>
        </div>
      </div>

      {/* Mobile customer sub-nav */}
      {!isAdmin && (
        <div className="flex items-center justify-center gap-2 border-t border-[#efe1cf] px-4 py-1.5 text-xs sm:hidden">
          {customerLinks.map((l) => {
            const active = pathname === l.href;
            return (
              <Link
                key={l.href}
                href={l.href}
                className={`rounded-md px-2.5 py-1 font-medium ${
                  active ? "bg-amber-100 text-amber-900" : "text-[#76604e]"
                }`}
              >
                {l.icon} {l.label}
              </Link>
            );
          })}
        </div>
      )}
    </header>
  );
}
