"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Overview" },
  { href: "/skills", label: "Shared skills" },
  { href: "/guard", label: "PHI guard" },
  { href: "/agent", label: "Cloud agent" },
];

export function Nav() {
  const path = usePathname();
  return (
    <header className="border-b border-line bg-white">
      <div className="mx-auto max-w-[1360px] px-6 h-14 flex items-center gap-8">
        <Link href="/" className="flex items-center gap-2.5 shrink-0">
          <span className="grid place-items-center size-7 rounded-md bg-brand text-white text-[13px] font-bold">CA</span>
          <span className="leading-tight">
            <span className="block text-[15px] font-semibold">Clinic Agent Platform</span>
            <span className="block text-[11px] text-muted">Northfield Specialty Clinic (fictional)</span>
          </span>
        </Link>
        <nav className="flex gap-1 overflow-x-auto">
          {LINKS.map((l) => {
            const active = l.href === "/" ? path === "/" : path.startsWith(l.href);
            return (
              <Link
                key={l.href}
                href={l.href}
                className={`px-3 py-1.5 rounded-md text-sm whitespace-nowrap ${active ? "bg-brand-soft text-brand font-medium" : "text-muted hover:text-ink hover:bg-panel"}`}
              >
                {l.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
