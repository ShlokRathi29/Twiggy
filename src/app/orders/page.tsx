"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Navbar } from "@/components/Navbar";
import { CookingLoader } from "@/components/CookingLoader";

interface OrderItem {
  dishId: string;
  name: string;
  price: number;
  quantity: number;
}

interface OrderRow {
  orderId: string;
  restaurantName: string;
  status: string;
  canCancel: boolean;
  items: OrderItem[];
  totalRupees: number;
  etaMinutes: number;
  placedAt: string;
}

const STAGES = [
  { key: "PLACED", label: "Placed", icon: "🧾" },
  { key: "ACCEPTED", label: "Accepted", icon: "👨‍🍳" },
  { key: "PREPARING", label: "Cooking", icon: "🔥" },
  { key: "OUT_FOR_DELIVERY", label: "On the way", icon: "🛵" },
  { key: "DELIVERED", label: "Served", icon: "🍽️" },
];

export default function OrdersPage() {
  const router = useRouter();
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [unauth, setUnauth] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [reorderingId, setReorderingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    const res = await fetch("/api/orders");
    if (res.status === 401) {
      setUnauth(true);
      setLoaded(true);
      return;
    }
    if (res.ok) {
      const data = await res.json();
      setOrders(data.orders ?? []);
    }
    setLoaded(true);
  }

  useEffect(() => {
    void load();
    const timer = setInterval(() => void load(), 10000);
    return () => clearInterval(timer);
  }, []);

  async function handleReorder(orderId: string) {
    setError(null);
    setReorderingId(orderId);
    try {
      const res = await fetch("/api/orders/reorder", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ orderId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message ?? "Could not reorder this meal.");
        return;
      }
      sessionStorage.setItem("twiggy_reorder_preview", JSON.stringify(data.preview));
      router.push("/");
    } finally {
      setReorderingId(null);
    }
  }

  const activeOrders = orders.filter((o) => o.status !== "DELIVERED" && o.status !== "CANCELLED");
  const pastOrders = orders.filter((o) => o.status === "DELIVERED" || o.status === "CANCELLED");

  function renderOrderCard(o: OrderRow, isActive: boolean) {
    const currentIdx = STAGES.findIndex((s) => s.key === o.status);
    const isCancelled = o.status === "CANCELLED";
    const placedDate = new Date(o.placedAt).toLocaleString("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
    });

    return (
      <div
        key={o.orderId}
        className="rounded-2xl border border-[#efe1cf] bg-white p-5 shadow-md shadow-amber-900/5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2 font-bold text-[#231811]">
              <span>🍳</span>
              <span>{o.restaurantName}</span>
            </div>
            <div className="mt-0.5 text-[11px] text-[#76604e]">{placedDate}</div>
          </div>
          <span
            className={`rounded-full border px-3 py-1 text-xs font-semibold ${
              isCancelled
                ? "border-red-200 bg-red-50 text-red-700"
                : isActive
                ? "border-amber-200 bg-amber-100 text-amber-900"
                : "border-emerald-200 bg-emerald-50 text-emerald-700"
            }`}
          >
            {o.status}
          </span>
        </div>

        {/* 5-Stage Kitchen Progress Bar for active orders */}
        {isActive && !isCancelled && (
          <div className="mt-5 grid grid-cols-5 gap-2">
            {STAGES.map((stage, i) => {
              const done = i <= currentIdx;
              const active = i === currentIdx;
              return (
                <div key={stage.key} className="flex flex-col items-center text-center">
                  <div
                    className={`flex h-9 w-9 items-center justify-center rounded-full border text-sm transition ${
                      active
                        ? "anim-pulse-warm border-amber-400 bg-amber-100 scale-105"
                        : done
                        ? "border-emerald-300 bg-emerald-50"
                        : "border-[#efe1cf] bg-[#fffaf3] opacity-45"
                    }`}
                  >
                    {stage.icon}
                  </div>
                  <span className={`mt-1.5 text-[10px] font-medium ${done ? "text-[#231811]" : "text-[#9c846f]"}`}>
                    {stage.label}
                  </span>
                </div>
              );
            })}
          </div>
        )}

        <div className="mt-4 space-y-1.5 border-t border-dashed border-[#e3d1ba] pt-3 text-sm text-[#231811]">
          {o.items.map((i) => (
            <div key={i.dishId} className="flex justify-between">
              <span>
                <span className="mr-1.5 rounded bg-amber-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-800">
                  {i.quantity}×
                </span>
                {i.name}
              </span>
              <span className="font-medium tabular-nums">₹{i.price * i.quantity}</span>
            </div>
          ))}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#efe1cf] pt-3 text-sm">
          <div className="flex items-center gap-4">
            <span className="text-xs text-[#76604e]">🛵 ETA ~{o.etaMinutes} min</span>
            <span className="font-bold text-orange-600 tabular-nums">Total ₹{o.totalRupees}</span>
          </div>
          <button
            disabled={reorderingId === o.orderId}
            onClick={() => void handleReorder(o.orderId)}
            className="rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 px-4 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:brightness-105 disabled:opacity-50"
          >
            {reorderingId === o.orderId ? "Adding to ticket…" : "🔁 Order again"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen text-[#231811]">
      <Navbar />
      <main className="mx-auto max-w-4xl space-y-8 px-4 py-10">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-[#231811]">Order History</h1>
            <p className="text-xs text-[#76604e]">All your meals are saved here — reorder in one click.</p>
          </div>
          <Link
            href="/"
            className="rounded-xl bg-amber-100 px-3.5 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-200"
          >
            + New order
          </Link>
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
            {error}
          </div>
        )}

        {!loaded ? (
          <div className="flex justify-center py-12">
            <CookingLoader label="Loading your order history…" />
          </div>
        ) : unauth ? (
          <div className="rounded-2xl border border-[#efe1cf] bg-white p-10 text-center shadow-sm">
            <div className="text-3xl">🛵</div>
            <p className="mt-2 text-sm text-[#76604e]">Please sign in to view your saved order history.</p>
            <Link
              href="/login"
              className="mt-4 inline-block rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 px-5 py-2 text-sm font-semibold text-white"
            >
              Sign in
            </Link>
          </div>
        ) : orders.length === 0 ? (
          <div className="rounded-2xl border border-[#efe1cf] bg-white p-10 text-center shadow-sm">
            <div className="anim-float text-4xl">🍽️</div>
            <p className="mt-3 text-sm font-medium text-[#231811]">No orders yet.</p>
            <Link
              href="/"
              className="mt-4 inline-block rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 px-5 py-2 text-sm font-semibold text-white"
            >
              Order your first meal
            </Link>
          </div>
        ) : (
          <div className="space-y-8">
            {activeOrders.length > 0 && (
              <section className="space-y-4">
                <h2 className="text-sm font-bold uppercase tracking-wide text-amber-800">
                  🔥 Active Orders ({activeOrders.length})
                </h2>
                <div className="space-y-4">{activeOrders.map((o) => renderOrderCard(o, true))}</div>
              </section>
            )}

            {pastOrders.length > 0 && (
              <section className="space-y-4">
                <h2 className="text-sm font-bold uppercase tracking-wide text-[#76604e]">
                  🕘 Past Orders ({pastOrders.length})
                </h2>
                <div className="space-y-4">{pastOrders.map((o) => renderOrderCard(o, false))}</div>
              </section>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
