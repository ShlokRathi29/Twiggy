"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Navbar } from "@/components/Navbar";

const ALL_ALLERGENS = ["peanut", "tree_nut", "dairy", "gluten", "soy", "egg", "shellfish"];
const CITIES = ["Bengaluru", "Mumbai", "Delhi", "Hyderabad", "Chennai", "Pune"];

export default function SignupPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [diet, setDiet] = useState("veg");
  const [city, setCity] = useState("Bengaluru");
  const [budget, setBudget] = useState("500");
  const [allergens, setAllergens] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  function toggleAllergen(a: string) {
    setAllergens((prev) => (prev.includes(a) ? prev.filter((x) => x !== a) : [...prev, a]));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email,
          password,
          diet,
          city,
          allergens,
          budgetRupees: budget ? Number(budget) : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message ?? "Signup failed.");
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
      <main className="mx-auto max-w-md px-4 py-12">
        <div className="text-center">
          <div className="anim-float mx-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-3xl shadow-lg shadow-orange-200">
            🥗
          </div>
          <h1 className="mt-4 text-2xl font-bold text-[#231811]">Create your food profile</h1>
          <p className="mt-1 text-sm text-[#76604e]">Your diet &amp; allergens are enforced on every single order.</p>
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
              className="mt-1 w-full rounded-xl border border-[#e3d1ba] bg-[#fffaf3] px-3.5 py-2.5 text-sm text-[#231811]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#76604e]">Password (min 6 chars)</label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#e3d1ba] bg-[#fffaf3] px-3.5 py-2.5 text-sm text-[#231811]"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#76604e]">Diet</label>
              <select
                value={diet}
                onChange={(e) => setDiet(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#e3d1ba] bg-[#fffaf3] px-3 py-2 text-sm text-[#231811]"
              >
                <option value="veg">🥗 Vegetarian</option>
                <option value="jain">🌿 Jain</option>
                <option value="eggetarian">🥚 Eggetarian</option>
                <option value="nonveg">🍗 Non-veg</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#76604e]">City</label>
              <select
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#e3d1ba] bg-[#fffaf3] px-3 py-2 text-sm text-[#231811]"
              >
                {CITIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#76604e]">Default budget (₹, optional)</label>
            <input
              type="number"
              min={50}
              value={budget}
              onChange={(e) => setBudget(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#e3d1ba] bg-[#fffaf3] px-3.5 py-2 text-sm text-[#231811]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#76604e]">🛡️ Allergens to block</label>
            <div className="mt-2 flex flex-wrap gap-2">
              {ALL_ALLERGENS.map((a) => (
                <button
                  key={a}
                  type="button"
                  onClick={() => toggleAllergen(a)}
                  className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                    allergens.includes(a)
                      ? "border-amber-400 bg-amber-100 text-amber-900"
                      : "border-[#e3d1ba] bg-[#fffaf3] text-[#76604e]"
                  }`}
                >
                  {allergens.includes(a) ? `🚫 ${a}` : a}
                </button>
              ))}
            </div>
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 py-2.5 text-sm font-semibold text-white shadow-md transition hover:brightness-105 disabled:opacity-50"
          >
            {loading ? "Setting your table…" : "Create account & start ordering"}
          </button>
          <p className="text-center text-xs text-[#76604e]">
            Already have one?{" "}
            <Link href="/login" className="font-semibold text-amber-800 hover:underline">
              Sign in
            </Link>
          </p>
        </form>
      </main>
    </div>
  );
}
