"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Navbar } from "@/components/Navbar";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message ?? "Login failed.");
        return;
      }
      router.push("/");
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen text-[#231811]">
      <Navbar />
      <main className="mx-auto max-w-md px-4 py-14">
        <div className="text-center">
          <div className="anim-float mx-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-3xl shadow-lg shadow-orange-200">
            🍲
          </div>
          <h1 className="mt-4 text-2xl font-bold text-[#231811]">Welcome back, foodie!</h1>
          <p className="mt-1 text-sm text-[#76604e]">Sign in to order with your saved allergen shield.</p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4 rounded-2xl border border-[#efe1cf] bg-white p-6 shadow-xl shadow-amber-900/5">
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          )}
          <div>
            <label className="block text-xs font-semibold text-[#76604e]">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#e3d1ba] bg-[#fffaf3] px-3.5 py-2.5 text-sm text-[#231811] focus:border-amber-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#76604e]">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#e3d1ba] bg-[#fffaf3] px-3.5 py-2.5 text-sm text-[#231811] focus:border-amber-500 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 py-2.5 text-sm font-semibold text-white shadow-md transition hover:brightness-105 disabled:opacity-50"
          >
            {loading ? "Warming up the kitchen…" : "Sign in"}
          </button>
          <p className="text-center text-xs text-[#76604e]">
            New here?{" "}
            <Link href="/signup" className="font-semibold text-amber-800 hover:underline">
              Create your food profile
            </Link>
          </p>
        </form>
      </main>
    </div>
  );
}
