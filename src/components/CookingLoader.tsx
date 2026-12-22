"use client";

import { useEffect, useState } from "react";

const DEFAULT_STEPS = [
  "Firing up the tandoor…",
  "Checking your allergen shield…",
  "Tossing fresh spice options…",
  "Simmering the menu for you…",
  "Plating the best matches…",
];

interface CookingLoaderProps {
  compact?: boolean;
  steps?: string[];
  label?: string;
}

export function CookingLoader({
  compact = false,
  steps = DEFAULT_STEPS,
  label,
}: CookingLoaderProps) {
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    if (label) return;
    const timer = setInterval(() => {
      setIdx((prev) => (prev + 1) % steps.length);
    }, 1700);
    return () => clearInterval(timer);
  }, [label, steps.length]);

  const text = label ?? steps[idx];

  return (
    <div
      className={`inline-flex items-center gap-3 rounded-2xl border border-amber-200 bg-white ${
        compact ? "px-3.5 py-2" : "px-5 py-3.5"
      } shadow-md shadow-amber-900/5`}
    >
      <div className={`relative flex items-center justify-center ${compact ? "h-10 w-12" : "h-14 w-16"}`}>
        {/* Steam wisps */}
        <span className="anim-steam-1 absolute left-3 top-1 h-2.5 w-1 rounded-full bg-amber-300/70 blur-[0.5px]" />
        <span className="anim-steam-2 absolute left-5 top-0.5 h-3 w-1 rounded-full bg-orange-300/60 blur-[0.5px]" />
        <span className="anim-steam-3 absolute left-7 top-1 h-2 w-1 rounded-full bg-amber-400/50 blur-[0.5px]" />

        {/* Tossing ingredients */}
        <span className="anim-hop-1 absolute left-2 top-3 h-2 w-2 rounded-full bg-emerald-500 shadow-sm" />
        <span className="anim-hop-2 absolute left-4.5 top-2.5 h-2 w-2 rounded-full bg-amber-400 shadow-sm" />
        <span className="anim-hop-3 absolute left-7 top-3 h-1.5 w-2.5 rounded-full bg-orange-500 shadow-sm" />

        {/* Skillet / Pan */}
        <svg
          viewBox="0 0 64 36"
          className={`anim-pan-toss relative z-10 mt-2 ${compact ? "h-6 w-10" : "h-8 w-14"}`}
          fill="none"
        >
          <path
            d="M6 14C6 22 12 27 22 27H34C42 27 46 22 46 14H6Z"
            fill="#3b2f27"
            stroke="#ea580c"
            strokeWidth="2"
          />
          <rect x="44" y="13" width="16" height="4" rx="2" fill="#92400e" />
          <path
            d="M11 16C12 19 16 21 22 21H32"
            stroke="#fbbf24"
            strokeWidth="1.5"
            strokeLinecap="round"
            opacity="0.7"
          />
        </svg>

        {/* Burner flame */}
        <div className="anim-flame absolute bottom-0 left-3.5 flex items-end gap-0.5">
          <span className="h-2 w-1.5 rounded-t-full bg-orange-500/90 blur-[0.4px]" />
          <span className="h-2.5 w-2 rounded-t-full bg-amber-400 blur-[0.4px]" />
          <span className="h-2 w-1.5 rounded-t-full bg-orange-600/90 blur-[0.4px]" />
        </div>
      </div>

      <div className="flex flex-col">
        <span className={`font-semibold text-[#231811] ${compact ? "text-xs" : "text-sm"}`}>
          {text}
        </span>
        {!compact && (
          <span className="text-[11px] text-[#76604e]">
            Fresh &amp; allergy-checked in real time
          </span>
        )}
      </div>
    </div>
  );
}
