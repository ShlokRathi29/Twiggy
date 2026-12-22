import Link from "next/link";

export function Footer() {
  return (
    <footer className="mt-10 border-t border-[#efe1cf] bg-white/70">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-6 text-xs text-[#76604e] sm:flex-row sm:items-center sm:justify-between">
        <div>
          <span className="font-semibold text-[#231811]">Twiggy Genie</span>
          <span className="mx-2">·</span>
          <span>Serving Bengaluru, Mumbai, Delhi, Hyderabad, Chennai &amp; Pune</span>
        </div>
        <nav aria-label="Footer" className="flex flex-wrap items-center gap-4">
          <Link href="/" className="hover:text-amber-800 hover:underline">Order Food</Link>
          <Link href="/orders" className="hover:text-amber-800 hover:underline">Order History</Link>
          <Link href="/profile" className="hover:text-amber-800 hover:underline">Safety Profile</Link>
          <Link href="/login" className="hover:text-amber-800 hover:underline">Sign In</Link>
          <Link href="/signup" className="hover:text-amber-800 hover:underline">Sign Up</Link>
          <Link href="/llms.txt" className="hover:text-amber-800 hover:underline">llms.txt</Link>
          <Link href="/sitemap.xml" className="hover:text-amber-800 hover:underline">Sitemap</Link>
        </nav>
      </div>
    </footer>
  );
}
