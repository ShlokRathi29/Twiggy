"use client";

import { useState } from "react";
import { Navbar } from "@/components/Navbar";
import { CookingLoader } from "@/components/CookingLoader";

interface InsightsData {
  includeSynthetic: boolean;
  profitAssumption: string;
  kpis: {
    totalOrders: number;
    revenueRupees: number;
    avgOrderValueRupees: number;
    estimatedProfitRupees: number;
    repeatCustomers: number;
    totalCustomers: number;
    previews: number;
    placedEvents: number;
    previewDropOffPct: number;
  };
  topDishes: Array<{ name: string; count: number; revenue: number }>;
  peakHours: Array<{ hour: string; count: number }>;
  citySplit: Array<{ city: string; orders: number; revenue: number }>;
  cuisineSplit: Array<{ cuisine: string; orders: number; revenue: number }>;
  unmetDemand: Array<{ reason: string; eventType: string; city: string; count: number }>;
  recommendedActions: string[];
}

export default function AdminPortalPage() {
  const [password, setPassword] = useState("");
  const [includeSynthetic, setIncludeSynthetic] = useState(true);
  const [data, setData] = useState<InsightsData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function fetchInsights(pw = password, inc = includeSynthetic) {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch(`/api/insights?includeSynthetic=${inc}`, {
        headers: { "x-insights-password": pw },
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.message ?? "Invalid admin password");
        setData(null);
        return;
      }
      setData(json);
    } finally {
      setLoading(false);
    }
  }

  const maxDishCount = data ? Math.max(1, ...data.topDishes.map((d) => d.count)) : 1;
  const maxCityRev = data ? Math.max(1, ...data.citySplit.map((c) => c.revenue)) : 1;
  const maxCuisineRev = data ? Math.max(1, ...data.cuisineSplit.map((c) => c.revenue)) : 1;
  const maxPeak = data ? Math.max(1, ...data.peakHours.map((h) => h.count)) : 1;

  return (
    <div className="min-h-screen text-[#231811]">
      <Navbar />

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-orange-200 bg-orange-50 px-2.5 py-0.5 text-[11px] font-semibold text-orange-700">
              <span>👨‍🍳</span> Kitchen Operations Portal
            </div>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#231811]">
              Admin Command Kitchen
            </h1>
            <p className="text-sm text-[#76604e]">
              Aggregate sales, peak hours &amp; unmet cravings — never exposes customer names or personal allergens.
            </p>
          </div>

          {data && (
            <div className="flex items-center gap-3">
              <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-[#efe1cf] bg-white px-3.5 py-2 text-xs font-medium text-[#231811] shadow-sm">
                <input
                  type="checkbox"
                  checked={includeSynthetic}
                  className="accent-orange-500"
                  onChange={(e) => {
                    const next = e.target.checked;
                    setIncludeSynthetic(next);
                    void fetchInsights(password, next);
                  }}
                />
                Include synthetic demo orders
              </label>
              <button
                onClick={() => void fetchInsights(password, includeSynthetic)}
                className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100"
              >
                🔄 Refresh
              </button>
            </div>
          )}
        </div>

        {loading && !data ? (
          <div className="flex justify-center py-16">
            <CookingLoader label="Simmering live kitchen analytics…" />
          </div>
        ) : !data ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void fetchInsights();
            }}
            className="mx-auto max-w-md space-y-4 rounded-2xl border border-[#efe1cf] bg-white p-7 shadow-xl shadow-amber-900/5"
          >
            <div className="text-center">
              <div className="anim-float mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-2xl shadow-md">
                🔐
              </div>
              <h2 className="mt-3 text-lg font-bold text-[#231811]">Staff Only — Head Chef Access</h2>
              <p className="mt-1 text-xs text-[#76604e]">Enter your `INSIGHTS_PASSWORD` to open the Admin Portal.</p>
            </div>
            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {error}
              </div>
            )}
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Admin password"
              className="w-full rounded-xl border border-[#e3d1ba] bg-[#fffaf3] px-4 py-2.5 text-sm text-[#231811] focus:border-amber-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 py-2.5 text-sm font-semibold text-white shadow-md transition hover:brightness-105"
            >
              {loading ? "Opening kitchen…" : "Unlock Admin Portal 🍳"}
            </button>
          </form>
        ) : (
          <div className="space-y-6">
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-900">
              ℹ️ {data.profitAssumption}
            </div>

            {/* KPI Grid */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                { icon: "📦", label: "Total Orders", value: data.kpis.totalOrders },
                { icon: "💰", label: "Gross Revenue", value: `₹${data.kpis.revenueRupees.toLocaleString()}` },
                { icon: "🍽️", label: "Avg Order Value", value: `₹${data.kpis.avgOrderValueRupees}` },
                { icon: "📈", label: "Est. Profit", value: `₹${data.kpis.estimatedProfitRupees.toLocaleString()}` },
                { icon: "🔁", label: "Repeat Diners", value: `${data.kpis.repeatCustomers} / ${data.kpis.totalCustomers}` },
                { icon: "🧾", label: "Previews Shown", value: data.kpis.previews },
                { icon: "📉", label: "Preview Drop-off", value: `${data.kpis.previewDropOffPct}%` },
                { icon: "🔥", label: "Unmet Cravings", value: data.unmetDemand.reduce((s, u) => s + u.count, 0) },
              ].map((kpi) => (
                <div
                  key={kpi.label}
                  className="rounded-2xl border border-[#efe1cf] bg-white p-4 shadow-sm"
                >
                  <div className="flex items-center justify-between text-xs font-medium text-[#76604e]">
                    <span>{kpi.label}</span>
                    <span className="text-base">{kpi.icon}</span>
                  </div>
                  <div className="mt-2 text-2xl font-bold tabular-nums text-[#231811]">{kpi.value}</div>
                </div>
              ))}
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <div className="rounded-2xl border border-[#efe1cf] bg-white p-5 shadow-sm">
                <h2 className="flex items-center gap-2 font-bold text-[#231811]">
                  <span>🏆</span> Best-Selling Dishes
                </h2>
                <div className="mt-4 space-y-3 text-xs">
                  {data.topDishes.map((d) => (
                    <div key={d.name}>
                      <div className="mb-1 flex justify-between text-[#231811]">
                        <span className="font-medium">{d.name}</span>
                        <span className="tabular-nums text-[#76604e]">{d.count} plates · ₹{d.revenue}</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-amber-100">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-amber-400 to-orange-500 transition-all duration-700"
                          style={{ width: `${Math.max(8, Math.round((d.count / maxDishCount) * 100))}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-[#efe1cf] bg-white p-5 shadow-sm">
                <h2 className="flex items-center gap-2 font-bold text-[#231811]">
                  <span>💡</span> Profit Playbook
                </h2>
                <ul className="mt-4 space-y-2.5 text-sm">
                  {data.recommendedActions.map((a, idx) => (
                    <li
                      key={idx}
                      className="flex gap-3 rounded-xl border border-[#efe1cf] bg-[#fffaf3] p-3 text-[#231811]"
                    >
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-200 text-xs font-bold text-amber-900">
                        {idx + 1}
                      </span>
                      <span className="text-xs leading-relaxed">{a}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-2xl border border-[#efe1cf] bg-white p-5 shadow-sm">
                <h2 className="flex items-center gap-2 font-bold text-[#231811]">
                  <span>📍</span> Revenue by City
                </h2>
                <div className="mt-4 space-y-3 text-xs">
                  {data.citySplit.map((c) => (
                    <div key={c.city}>
                      <div className="mb-1 flex justify-between text-[#231811]">
                        <span className="font-medium">{c.city}</span>
                        <span className="tabular-nums text-[#76604e]">{c.orders} orders · ₹{c.revenue}</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-emerald-100">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 transition-all duration-700"
                          style={{ width: `${Math.max(8, Math.round((c.revenue / maxCityRev) * 100))}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-[#efe1cf] bg-white p-5 shadow-sm">
                <h2 className="flex items-center gap-2 font-bold text-[#231811]">
                  <span>🍛</span> Revenue by Cuisine
                </h2>
                <div className="mt-4 space-y-3 text-xs">
                  {data.cuisineSplit.map((c) => (
                    <div key={c.cuisine}>
                      <div className="mb-1 flex justify-between text-[#231811]">
                        <span className="font-medium">{c.cuisine}</span>
                        <span className="tabular-nums text-[#76604e]">{c.orders} orders · ₹{c.revenue}</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-orange-100">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-orange-400 to-amber-500 transition-all duration-700"
                          style={{ width: `${Math.max(8, Math.round((c.revenue / maxCuisineRev) * 100))}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-[#efe1cf] bg-white p-5 shadow-sm">
                <h2 className="flex items-center gap-2 font-bold text-[#231811]">
                  <span>⏰</span> Peak Kitchen Hours (IST)
                </h2>
                <div className="mt-4 space-y-2 text-xs">
                  {data.peakHours.slice(0, 6).map((h) => (
                    <div key={h.hour} className="flex items-center gap-3">
                      <span className="w-12 font-mono text-[#76604e]">{h.hour}</span>
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-amber-100">
                        <div
                          className="h-full rounded-full bg-amber-500"
                          style={{ width: `${Math.max(10, Math.round((h.count / maxPeak) * 100))}%` }}
                        />
                      </div>
                      <span className="w-8 text-right font-semibold tabular-nums text-amber-800">{h.count}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-[#efe1cf] bg-white p-5 shadow-sm">
                <h2 className="flex items-center gap-2 font-bold text-[#231811]">
                  <span>⚠️</span> Unmet Demand
                </h2>
                {data.unmetDemand.length === 0 ? (
                  <p className="mt-3 text-xs text-[#76604e]">No unmet-demand searches logged yet.</p>
                ) : (
                  <div className="mt-3 space-y-2 text-xs">
                    {data.unmetDemand.map((u, i) => (
                      <div
                        key={i}
                        className="flex items-center justify-between gap-2 rounded-lg border border-[#efe1cf] bg-[#fffaf3] px-3 py-2"
                      >
                        <span className="text-[#231811]">
                          <strong className="text-orange-700">{u.city}</strong> · {u.eventType} ({u.reason})
                        </span>
                        <span className="rounded-full bg-orange-100 px-2 py-0.5 font-semibold text-orange-800">
                          {u.count}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
