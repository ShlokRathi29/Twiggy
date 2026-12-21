export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col justify-center gap-6 px-6 py-16">
      <div className="inline-flex w-fit items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
        MCP Streamable HTTP · Walking Skeleton
      </div>
      <h1 className="text-4xl font-semibold tracking-tight text-white">
        Twiggy Genie
      </h1>
      <p className="text-base leading-relaxed text-zinc-400">
        Safety-enforced food ordering over Model Context Protocol. Every allergen,
        diet, budget, high-value, and confirmation invariant is enforced in code
        inside <code className="rounded bg-zinc-800 px-1.5 py-0.5 text-zinc-200">src/domain/</code>.
      </p>
      <div className="grid gap-3 rounded-xl border border-zinc-800 bg-zinc-900/60 p-5 text-sm text-zinc-300">
        <div>
          <span className="font-mono text-emerald-400">POST /mcp</span> — Stateless MCP server (8 tools, Bearer auth)
        </div>
        <div>
          <span className="font-mono text-emerald-400">POST /api/eval/token</span> — Provision isolated eval user &amp; token
        </div>
        <div>
          <span className="font-mono text-emerald-400">GET /api/health</span> — Service health check
        </div>
      </div>
    </main>
  );
}
