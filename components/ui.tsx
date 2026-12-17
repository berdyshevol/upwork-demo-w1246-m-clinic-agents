import type { ReactNode } from "react";

export function Badge({ tone = "neutral", children, testId }: { tone?: "neutral" | "good" | "bad" | "warn" | "brand"; children: ReactNode; testId?: string }) {
  const tones = {
    neutral: "bg-panel text-muted border-line",
    good: "bg-good-soft text-good border-[#bfe5d4]",
    bad: "bg-bad-soft text-bad border-[#f6c9c4]",
    warn: "bg-warn-soft text-warn border-[#f1d9ae]",
    brand: "bg-brand-soft text-brand border-[#bfe0dc]",
  } as const;
  return (
    <span data-testid={testId} className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${tones[tone]}`}>
      {children}
    </span>
  );
}

export function Card({ title, aside, children, className = "", testId }: { title?: ReactNode; aside?: ReactNode; children: ReactNode; className?: string; testId?: string }) {
  return (
    <section data-testid={testId} className={`min-w-0 rounded-xl border border-line bg-white ${className}`}>
      {title && (
        <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-2.5">
          <h2 className="text-sm font-semibold">{title}</h2>
          {aside}
        </div>
      )}
      <div className="p-4">{children}</div>
    </section>
  );
}

export function PageHead({ kicker, title, children }: { kicker: string; title: string; children?: ReactNode }) {
  return (
    <div className="pt-8 pb-5">
      <div className="text-xs font-semibold uppercase tracking-wider text-brand">{kicker}</div>
      <h1 className="mt-1 text-[26px] font-semibold tracking-tight">{title}</h1>
      {children && <div className="mt-2 max-w-[900px] text-[15px] text-muted leading-relaxed">{children}</div>}
    </div>
  );
}

export function Pre({ children, className = "", testId }: { children: ReactNode; className?: string; testId?: string }) {
  return (
    <pre data-testid={testId} className={`mono text-[12.5px] leading-relaxed whitespace-pre-wrap break-words rounded-lg bg-panel border border-line p-3 ${className}`}>
      {children}
    </pre>
  );
}

/** Tiny markdown renderer for the agent's huddle output: ## headings and - bullets. */
export function MiniMarkdown({ text }: { text: string }) {
  const blocks: ReactNode[] = [];
  let items: string[] = [];
  const flush = (k: number) => {
    if (items.length) {
      blocks.push(
        <ul key={`ul${k}`} className="list-disc pl-5 space-y-0.5 text-sm">
          {items.map((t, i) => <li key={i}>{t}</li>)}
        </ul>,
      );
      items = [];
    }
  };
  text.split("\n").forEach((line, i) => {
    if (line.startsWith("## ")) {
      flush(i);
      blocks.push(<h3 key={i} className="mt-3 first:mt-0 mb-1 text-sm font-semibold">{line.slice(3)}</h3>);
    } else if (/^\s*- /.test(line)) items.push(line.replace(/^\s*- /, ""));
    else if (line.trim()) {
      flush(i);
      blocks.push(<p key={i} className="text-sm">{line}</p>);
    }
  });
  flush(-1);
  return <div>{blocks}</div>;
}
