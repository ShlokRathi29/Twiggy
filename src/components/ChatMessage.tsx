"use client";

import React from "react";

function renderInline(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={i} className="font-semibold text-[#231811]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={i}>{part}</React.Fragment>;
  });
}

function isTableSeparator(line: string): boolean {
  return /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)+\|?\s*$/.test(line);
}

function splitTableRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((c) => c.trim());
}

export function ChatMessage({
  content,
  isUser,
  onSelectOption,
  disabled,
}: {
  content: string;
  isUser: boolean;
  onSelectOption?: (value: string) => void;
  disabled?: boolean;
}) {
  if (isUser) {
    return <span className="whitespace-pre-wrap">{content}</span>;
  }

  const lines = content.split("\n");
  const blocks: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i].trim();

    if (!line) {
      i++;
      continue;
    }

    // Markdown table -> sleek compact menu table
    if (line.includes("|") && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
      const headers = splitTableRow(lines[i]);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().includes("|")) {
        rows.push(splitTableRow(lines[i]));
        i++;
      }
      blocks.push(
        <div
          key={`tbl-${i}`}
          className="my-2 overflow-hidden rounded-xl border border-[#efe1cf] bg-[#fffaf3]"
        >
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#efe1cf] bg-amber-50 text-[11px] font-semibold text-amber-900">
                {headers.map((h, hi) => (
                  <th key={hi} className="px-2.5 py-1.5">
                    {renderInline(h)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f3e8da]">
              {rows.map((row, ri) => (
                <tr key={ri} className="bg-white/80 hover:bg-amber-50/40 transition">
                  {row.map((cell, ci) => (
                    <td key={ci} className="px-2.5 py-1.5 text-[#3b2a1e]">
                      {renderInline(cell)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    // Numbered list -> clickable numbered dish selector cards
    if (/^\d+[.)]\s+/.test(line)) {
      const items: Array<{ num: string; text: string }> = [];
      while (i < lines.length && /^\d+[.)]\s+/.test(lines[i].trim())) {
        const raw = lines[i].trim();
        const match = raw.match(/^(\d+)[.)]\s+(.+)$/);
        if (match) items.push({ num: match[1], text: match[2] });
        i++;
      }
      blocks.push(
        <div key={`ol-${i}`} className="my-1.5 space-y-1.5">
          {items.map((item) => (
            <button
              key={item.num}
              type="button"
              disabled={disabled || !onSelectOption}
              onClick={() => onSelectOption?.(item.num)}
              className="flex w-full items-center gap-2.5 rounded-xl border border-[#efe1cf] bg-[#fffaf3] px-3 py-2 text-left text-xs leading-snug text-[#231811] transition hover:border-amber-400 hover:bg-amber-50 disabled:cursor-default disabled:opacity-80"
            >
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-gradient-to-br from-amber-400 to-orange-500 text-[11px] font-bold text-white shadow-sm">
                {item.num}
              </span>
              <span className="flex-1">{renderInline(item.text)}</span>
            </button>
          ))}
        </div>
      );
      continue;
    }

    // Bullet list -> crisp menu items
    if (/^[-•*]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^[-•*]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-•*]\s+/, ""));
        i++;
      }
      blocks.push(
        <ul key={`ul-${i}`} className="my-1.5 space-y-1">
          {items.map((item, ii) => (
            <li
              key={ii}
              className="flex items-start gap-2 rounded-lg border border-[#f2e5d5] bg-[#fffaf3] px-2.5 py-1.5 text-xs leading-snug text-[#231811]"
            >
              <span className="mt-0.5 text-amber-500">•</span>
              <span>{renderInline(item)}</span>
            </li>
          ))}
        </ul>
      );
      continue;
    }

    blocks.push(
      <p key={`p-${i}`} className="text-[13.5px] leading-snug text-[#231811]">
        {renderInline(line)}
      </p>
    );
    i++;
  }

  return <div className="space-y-1.5">{blocks}</div>;
}
