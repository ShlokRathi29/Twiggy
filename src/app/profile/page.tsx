"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Navbar } from "@/components/Navbar";
import { CookingLoader } from "@/components/CookingLoader";

const ALL_ALLERGENS = ["peanut", "tree_nut", "dairy", "gluten", "soy", "egg", "shellfish"];
const CITIES = ["Bengaluru", "Mumbai", "Delhi", "Hyderabad", "Chennai", "Pune"];

interface TokenMeta {
  id: string;
  label: string;
  revokedAt: string | null;
  createdAt: string;
}

export default function ProfilePage() {
  const router = useRouter();
  const [loaded, setLoaded] = useState(false);
  const [unauth, setUnauth] = useState(false);
  const [diet, setDiet] = useState("veg");
  const [city, setCity] = useState("Bengaluru");
  const [budget, setBudget] = useState("");
  const [addressLabel, setAddressLabel] = useState("");
  const [allergens, setAllergens] = useState<string[]>([]);
  const [tokens, setTokens] = useState<TokenMeta[]>([]);
  const [newTokenLabel, setNewTokenLabel] = useState("claude-desktop");
  const [mintedToken, setMintedToken] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  async function load() {
    const res = await fetch("/api/profile");
    if (res.status === 401) {
      setUnauth(true);
      setLoaded(true);
      return;
    }
    const data = await res.json();
    setDiet(data.user.diet);
    setCity(data.user.city);
    setBudget(data.user.budgetRupees ? String(data.user.budgetRupees) : "");
    setAddressLabel(data.user.addressLabel ?? "");
    setAllergens(data.user.allergens ?? []);
    setTokens(data.tokens ?? []);
    setLoaded(true);
  }

  useEffect(() => {
    void load();
  }, []);

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setStatus(null);
    const res = await fetch("/api/profile", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        diet,
        city,
        allergens,
        budgetRupees: budget ? Number(budget) : null,
        addressLabel: addressLabel || null,
      }),
    });
    setStatus(res.ok ? "✅ Preferences & allergen shield saved." : "Failed to save profile.");
  }

  async function createToken() {
    setMintedToken(null);
    const res = await fetch("/api/profile/tokens", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ label: newTokenLabel || "external-ai" }),
    });
    if (res.ok) {
      const data = await res.json();
      setMintedToken(data.token);
      void load();
    }
  }

  async function revokeToken(id: string) {
    await fetch(`/api/profile/tokens?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    void load();
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="min-h-screen text-[#231811]">
      <Navbar />
      <main className="mx-auto max-w-3xl space-y-6 px-4 py-10">
        {!loaded ? (
          <div className="flex justify-center py-12">
            <CookingLoader label="Loading your profile…" />
          </div>
        ) : unauth ? (
          <div className="rounded-2xl border border-[#efe1cf] bg-white p-10 text-center shadow-sm">
            <div className="text-3xl">🛡️</div>
            <p className="mt-2 text-sm text-[#76604e]">Please sign in to manage your allergen shield &amp; profile.</p>
            <Link
              href="/login"
              className="mt-4 inline-block rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 px-5 py-2 text-sm font-semibold text-white"
            >
              Sign in
            </Link>
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-2xl font-bold text-[#231811]">My Food Profile</h1>
                <p className="text-xs text-[#76604e]">Saved allergens &amp; diet are enforced automatically on every order.</p>
              </div>
              <button
                onClick={logout}
                className="rounded-xl border border-[#e3d1ba] bg-white px-3.5 py-1.5 text-xs font-medium text-[#231811] hover:bg-amber-50"
              >
                Sign out
              </button>
            </div>

            <form onSubmit={saveProfile} className="space-y-4 rounded-2xl border border-[#efe1cf] bg-white p-6 shadow-md shadow-amber-900/5">
              <div className="grid gap-4 sm:grid-cols-3">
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
                <div>
                  <label className="block text-xs font-semibold text-[#76604e]">Default budget (₹)</label>
                  <input
                    type="number"
                    value={budget}
                    onChange={(e) => setBudget(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#e3d1ba] bg-[#fffaf3] px-3 py-2 text-sm text-[#231811]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#76604e]">Delivery address label</label>
                <input
                  type="text"
                  value={addressLabel}
                  onChange={(e) => setAddressLabel(e.target.value)}
                  placeholder="Defaults to city center if empty"
                  className="mt-1 w-full rounded-xl border border-[#e3d1ba] bg-[#fffaf3] px-3 py-2 text-sm text-[#231811]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#76604e]">
                  🛡️ Allergen Shield (cannot be overridden in chat)
                </label>
                <div className="mt-2 flex flex-wrap gap-2">
                  {ALL_ALLERGENS.map((a) => (
                    <button
                      key={a}
                      type="button"
                      onClick={() =>
                        setAllergens((prev) => (prev.includes(a) ? prev.filter((x) => x !== a) : [...prev, a]))
                      }
                      className={`rounded-full border px-3.5 py-1 text-xs font-semibold transition ${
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
              <div className="flex items-center gap-3 pt-1">
                <button
                  type="submit"
                  className="rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 px-5 py-2 text-sm font-semibold text-white shadow-sm"
                >
                  Save preferences
                </button>
                {status && <span className="text-xs font-medium text-emerald-700">{status}</span>}
              </div>
            </form>

            {/* Tucked cleanly inside a collapsible section so everyday diners aren't distracted */}
            <details className="group rounded-2xl border border-[#efe1cf] bg-white p-5 shadow-sm">
              <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-semibold text-[#231811]">
                <span>🔑 Advanced: Connect External AI Assistants (Claude / Cursor / MCP)</span>
                <span className="text-xs text-[#76604e] group-open:rotate-180 transition">▼</span>
              </summary>
              <div className="mt-4 space-y-3 border-t border-[#efe1cf] pt-4">
                <p className="text-xs text-[#76604e]">
                  Optional: mint a personal key if you want Claude Desktop, Cursor, or MCP Inspector to order using your saved diet &amp; allergen shield at <code className="rounded bg-amber-50 px-1 py-0.5 text-amber-800">/mcp</code>. You don&apos;t need this to use the web app.
                </p>
                <div className="flex gap-2">
                  <input
                    value={newTokenLabel}
                    onChange={(e) => setNewTokenLabel(e.target.value)}
                    placeholder="Label (e.g. cursor)"
                    className="flex-1 rounded-xl border border-[#e3d1ba] bg-[#fffaf3] px-3 py-2 text-sm text-[#231811]"
                  />
                  <button
                    onClick={createToken}
                    className="rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 px-4 py-2 text-sm font-semibold text-white"
                  >
                    Generate key
                  </button>
                </div>
                {mintedToken && (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs">
                    <div className="font-semibold text-emerald-800">Copy this key now (shown only once):</div>
                    <code className="mt-1 block break-all text-emerald-950">{mintedToken}</code>
                  </div>
                )}
                <div className="space-y-2">
                  {tokens.map((t) => (
                    <div
                      key={t.id}
                      className="flex items-center justify-between rounded-xl border border-[#efe1cf] bg-[#fffaf3] px-3.5 py-2 text-xs"
                    >
                      <div>
                        <span className="font-medium text-[#231811]">{t.label}</span>
                        <span className="ml-2 text-[#76604e]">
                          {t.revokedAt ? "revoked" : "active"}
                        </span>
                      </div>
                      {!t.revokedAt && (
                        <button onClick={() => revokeToken(t.id)} className="font-medium text-red-600 hover:underline">
                          Revoke
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </details>
          </>
        )}
      </main>
    </div>
  );
}
