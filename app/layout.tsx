import type { Metadata } from "next";
import { IBM_Plex_Sans, IBM_Plex_Mono } from "next/font/google";
import "./globals.css";
import { Nav } from "@/components/nav";
import { PORTFOLIO_URL, REPO_URL } from "@/lib/data";

const sans = IBM_Plex_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-plex-sans" });
const mono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-plex-mono" });

export const metadata: Metadata = {
  title: "Clinic Agent Platform - demo",
  description: "Shared skills with evals, a HIPAA PHI guard hook and a scheduled Claude Agent SDK agent. Synthetic data only.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`}>
      <body className="min-h-screen antialiased">
        <div className="bg-warn-soft text-warn text-[13px] border-b border-[#f1d9ae]" data-testid="sample-banner">
          <div className="mx-auto max-w-[1360px] px-6 py-1.5">
            <strong className="font-semibold">SAMPLE DATA.</strong> Northfield Specialty Clinic is fictional. Every patient, phone number and note is synthetic. No login, nothing leaves your browser except page loads.
          </div>
        </div>
        <Nav />
        <main className="mx-auto max-w-[1360px] px-6 pb-16">{children}</main>
        <footer className="border-t border-line mt-10">
          <div className="mx-auto max-w-[1360px] px-6 py-6 text-sm text-muted flex flex-wrap gap-x-6 gap-y-2 justify-between">
            <span>
              Demo built by <a className="text-brand underline underline-offset-2" href={PORTFOLIO_URL}>Oleg Berdyshev</a> on synthetic data.
            </span>
            <a className="text-brand underline underline-offset-2" href={REPO_URL}>Source: the Claude Code plugin repo</a>
          </div>
        </footer>
      </body>
    </html>
  );
}
