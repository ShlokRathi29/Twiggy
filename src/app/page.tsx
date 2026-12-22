"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { CookingLoader } from "@/components/CookingLoader";
import { ChatMessage } from "@/components/ChatMessage";

interface ChatMsg {
  role: "user" | "assistant";
  content: string;
}

interface CartView {
  restaurant?: { name: string; city: string; cuisine?: string } | null;
  items?: Array<{ dishId: string; name: string; quantity: number; lineTotal: number }>;
  subtotalRupees?: number;
  deliveryFeeRupees?: number;
  taxRupees?: number;
  totalRupees?: number;
  etaMinutes?: number | null;
  confirmationId?: string;
  needsHighValueConfirmation?: boolean;
  overBudgetBy?: number;
}

const CRAVING_CHIPS = [
  { emoji: "🌶️", label: "Spicy veg under ₹300", prompt: "order something spicy veg under 300 that arrives in 30 minutes" },
  { emoji: "🍨", label: "Sweet under ₹500", prompt: "something sweet to eat under 500" },
  { emoji: "🥗", label: "Light Jain lunch", prompt: "get me a light jain lunch" },
  { emoji: "🍛", label: "Biryani for two", prompt: "biryani for two" },
];

export default function HomePage() {
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [profileSummary, setProfileSummary] = useState<string>("");
  const [conversationId] = useState(() => `conv-${Math.random().toString(36).slice(2, 10)}`);
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      role: "assistant",
      content:
        "Namaste! I'm your Twiggy Genie chef assistant 🍲\nTell me what you're craving, your spice mood, or budget—I'll check every dish against your diet & allergen shield before plating your order.",
    },
  ]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [cart, setCart] = useState<CartView | null>(null);
  const [order, setOrder] = useState<{ orderId?: string; status?: string; totalRupees?: number } | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    // Load any reorder preview pushed from Order History
    try {
      const savedPreview = sessionStorage.getItem("twiggy_reorder_preview");
      if (savedPreview) {
        const preview = JSON.parse(savedPreview) as CartView;
        setCart(preview);
        setMessages((prev) => [
          ...prev,
          {
            role: "assistant",
            content: `Loaded your reorder from ${preview.restaurant?.name ?? "your past order"} into the Order Ticket (Total ₹${preview.totalRupees ?? 0})! Click Confirm & Place Order when you're ready. ✅`,
          },
        ]);
        sessionStorage.removeItem("twiggy_reorder_preview");
      }
    } catch {
      // ignore storage errors
    }

    fetch("/api/profile")
      .then(async (res) => {
        if (!res.ok) {
          setSignedIn(false);
          return;
        }
        const data = await res.json();
        setSignedIn(true);
        const u = data.user;
        setProfileSummary(
          `📍 ${u.city}  •  🥗 ${u.diet}${
            u.allergens?.length ? `  •  🛡️ No ${u.allergens.join(", ")}` : ""
          }${u.budgetRupees ? `  •  💰 ₹${u.budgetRupees}` : ""}`
        );
      })
      .catch(() => setSignedIn(false));
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  useEffect(() => {
    if (signedIn && !sending) {
      inputRef.current?.focus();
    }
  }, [signedIn, sending]);

  useEffect(() => {
    function handleGlobalKey(e: KeyboardEvent) {
      if (!signedIn || sending) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target?.isContentEditable) return;
      if (e.key.length === 1) {
        inputRef.current?.focus();
      }
    }
    window.addEventListener("keydown", handleGlobalKey);
    return () => window.removeEventListener("keydown", handleGlobalKey);
  }, [signedIn, sending]);

  async function sendMessage(
    text: string,
    opts?: { uiConfirmed?: boolean; uiConfirmHighValue?: boolean; confirmationId?: string }
  ) {
    const trimmed = text.trim();
    if (!trimmed && !opts?.uiConfirmed) return;

    const nextMessages: ChatMsg[] = opts?.uiConfirmed
      ? messages
      : [...messages, { role: "user", content: trimmed }];
    if (!opts?.uiConfirmed) {
      setMessages(nextMessages);
      setInput("");
    }
    setSending(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          conversationId,
          messages: nextMessages.map((m) => ({ role: m.role, content: m.content })),
          uiConfirmed: opts?.uiConfirmed,
          uiConfirmHighValue: opts?.uiConfirmHighValue,
          confirmationId: opts?.confirmationId,
        }),
      });
      const data = await res.json();
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: data.reply ?? data.message ?? "Sorry, something went wrong." },
      ]);
      if (data.preview) setCart(data.preview);
      else if (data.cart !== undefined) setCart(data.cart);
      if (data.order) setOrder(data.order);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="min-h-screen text-[#231811]">
      <Navbar />

      <main className="mx-auto max-w-6xl px-4 pt-5 pb-2">
        <h1 className="mb-3 text-xl font-bold tracking-tight text-[#231811] sm:text-2xl">
          Order Safe, Delicious Food
        </h1>
        <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        {/* Chat Counter */}
        <section className="flex h-[calc(100vh-110px)] flex-col overflow-hidden rounded-2xl border border-[#efe1cf] bg-white shadow-xl shadow-amber-900/5">
          {/* Dietary Shield Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#efe1cf] bg-[#fff5e8] px-4 py-2.5 text-xs">
            {signedIn ? (
              <span className="font-semibold text-amber-900">{profileSummary}</span>
            ) : (
              <span className="text-[#76604e]">
                Sign in to unlock your allergen shield &amp; start ordering
              </span>
            )}
            {signedIn === false && (
              <div className="flex items-center gap-2">
                <Link
                  href="/login"
                  className="rounded-md bg-amber-100 px-2.5 py-1 font-semibold text-amber-900 hover:bg-amber-200"
                >
                  Sign in
                </Link>
                <Link
                  href="/signup"
                  className="rounded-md bg-gradient-to-r from-amber-400 to-orange-500 px-2.5 py-1 font-semibold text-white"
                >
                  Sign up
                </Link>
              </div>
            )}
            {signedIn === true && (
              <Link href="/profile" className="font-medium text-amber-800 hover:underline">
                Edit preferences →
              </Link>
            )}
          </div>

          {/* Quick Craving Chips */}
          <div className="flex gap-2 overflow-x-auto border-b border-[#efe1cf] bg-[#fffaf3] px-4 py-2.5">
            {CRAVING_CHIPS.map((chip) => (
              <button
                key={chip.label}
                type="button"
                disabled={!signedIn || sending}
                onClick={() => void sendMessage(chip.prompt)}
                className="flex shrink-0 items-center gap-1.5 rounded-full border border-amber-200 bg-white px-3 py-1 text-xs font-medium text-[#3b2a1e] shadow-sm transition hover:border-amber-400 hover:bg-amber-50 disabled:opacity-40"
              >
                <span>{chip.emoji}</span>
                <span>{chip.label}</span>
              </button>
            ))}
          </div>

          {/* Messages */}
          <div className="flex-1 space-y-4 overflow-y-auto bg-[#fffdf9] px-4 py-5">
            {messages.map((m, i) => (
              <div
                key={i}
                className={`anim-msg-in flex items-end gap-2.5 ${
                  m.role === "user" ? "justify-end" : "justify-start"
                }`}
              >
                {m.role === "assistant" && (
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-amber-200 bg-amber-50 text-sm">
                    👨‍🍳
                  </div>
                )}
                <div
                  className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-sm shadow-sm ${
                    m.role === "user"
                      ? "rounded-br-sm bg-gradient-to-br from-amber-400 to-orange-500 font-medium text-white"
                      : "rounded-bl-sm border border-[#efe1cf] bg-white text-[#231811]"
                  }`}
                >
                  <ChatMessage
                    content={m.content}
                    isUser={m.role === "user"}
                    disabled={!signedIn || sending}
                    onSelectOption={(num) => void sendMessage(num)}
                  />
                </div>
              </div>
            ))}

            {sending && (
              <div className="anim-msg-in flex items-end gap-2.5">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-amber-200 bg-amber-50 text-sm">
                  👨‍🍳
                </div>
                <CookingLoader />
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage(input);
            }}
            className="flex items-center gap-2 border-t border-[#efe1cf] bg-[#fff5e8] p-3"
          >
            <input
              ref={inputRef}
              autoFocus
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                signedIn
                  ? "Craving masala dosa, spicy biryani, or a quick dessert?"
                  : "Sign in above to chat with Genie..."
              }
              disabled={!signedIn || sending}
              className="flex-1 rounded-xl border border-[#e3d1ba] bg-white px-4 py-2.5 text-sm text-[#231811] placeholder:text-[#9c846f] focus:border-amber-500 focus:outline-none disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={!signedIn || sending}
              className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-orange-200 transition hover:brightness-105 disabled:opacity-50"
            >
              <span>Order</span>
              <span>🔥</span>
            </button>
          </form>
        </section>

        {/* Order Ticket Panel (Clean, zero technical logs) */}
        <aside className="space-y-4">
          <div className="overflow-hidden rounded-2xl border border-[#efe1cf] bg-white shadow-xl shadow-amber-900/5">
            <div className="flex items-center justify-between border-b border-dashed border-[#e3d1ba] bg-[#fff5e8] px-4 py-3">
              <div className="flex items-center gap-2">
                <span className="text-base">🧾</span>
                <h2 className="text-sm font-bold tracking-wide text-[#231811] uppercase">
                  Order Ticket
                </h2>
              </div>
              {cart?.etaMinutes ? (
                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                  🛵 ~{cart.etaMinutes} min
                </span>
              ) : null}
            </div>

            <div className="p-4">
              {!cart || !cart.items || cart.items.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-8 text-center">
                  <div className="anim-float-slow text-4xl">🍽️</div>
                  <p className="mt-2.5 text-sm font-medium text-[#231811]">Your plate is empty</p>
                  <p className="mt-0.5 text-xs text-[#76604e]">
                    Ask Genie to add something or reorder from{" "}
                    <Link href="/orders" className="text-amber-700 underline">
                      Order History
                    </Link>
                    .
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5 text-xs">
                  {cart.restaurant && (
                    <div className="flex items-center justify-between rounded-xl bg-amber-50 px-3 py-2">
                      <span className="font-semibold text-amber-900">🍳 {cart.restaurant.name}</span>
                      <span className="text-[10px] text-[#76604e]">{cart.restaurant.city}</span>
                    </div>
                  )}

                  <div className="space-y-2 pt-1">
                    {cart.items.map((item) => (
                      <div key={item.dishId} className="flex items-center justify-between text-[#231811]">
                        <span className="pr-2 font-medium">
                          <span className="mr-1.5 inline-block rounded bg-amber-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-800">
                            {item.quantity}×
                          </span>
                          {item.name}
                        </span>
                        <span className="font-semibold tabular-nums">₹{item.lineTotal}</span>
                      </div>
                    ))}
                  </div>

                  <div className="space-y-1 border-t border-dashed border-[#e3d1ba] pt-2.5 text-[#76604e]">
                    <div className="flex justify-between">
                      <span>Subtotal</span>
                      <span className="tabular-nums">₹{cart.subtotalRupees ?? 0}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Delivery fee</span>
                      <span className="tabular-nums">₹{cart.deliveryFeeRupees ?? 0}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>GST (5%)</span>
                      <span className="tabular-nums">₹{cart.taxRupees ?? 0}</span>
                    </div>
                    <div className="mt-1.5 flex justify-between border-t border-[#efe1cf] pt-2 text-sm font-bold text-[#231811]">
                      <span>Total</span>
                      <span className="tabular-nums text-orange-600">₹{cart.totalRupees ?? 0}</span>
                    </div>
                  </div>

                  {cart.overBudgetBy && cart.overBudgetBy > 0 ? (
                    <div className="rounded-lg border border-orange-200 bg-orange-50 px-3 py-1.5 text-orange-800">
                      ⚠️ Over budget by ₹{cart.overBudgetBy}
                    </div>
                  ) : null}

                  {cart.confirmationId && (
                    <button
                      disabled={sending}
                      onClick={() =>
                        void sendMessage("", {
                          uiConfirmed: true,
                          uiConfirmHighValue: Boolean(cart.needsHighValueConfirmation),
                          confirmationId: cart.confirmationId,
                        })
                      }
                      className="anim-pulse-warm mt-2 w-full rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-600 py-2.5 text-xs font-bold text-white shadow-md transition hover:brightness-105 disabled:opacity-50"
                    >
                      {cart.needsHighValueConfirmation
                        ? "Confirm High-Value Feast (> ₹2,000) ✅"
                        : "Confirm & Place Order ✅"}
                    </button>
                  )}
                </div>
              )}
            </div>
            <div className="receipt-edge h-2 w-full" />
          </div>

          {order && (
            <div className="anim-msg-in rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-xs shadow-sm">
              <div className="flex items-center justify-between">
                <span className="font-bold text-emerald-800">🛵 Order {order.status}</span>
                {order.totalRupees ? (
                  <span className="font-bold text-emerald-900">₹{order.totalRupees}</span>
                ) : null}
              </div>
              <div className="mt-1 truncate font-mono text-[11px] text-emerald-700">{order.orderId}</div>
              <Link
                href="/orders"
                className="mt-2.5 inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-700"
              >
                Track in Order History →
              </Link>
            </div>
          )}
        </aside>
        </div>
      </main>
    </div>
  );
}
