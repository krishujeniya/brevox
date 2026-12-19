import { ArrowUpRight } from "lucide-react";
import { CopyButton } from "@/components/CopyButton";
import { Reveal } from "@/components/Reveal";
import { LINKS, PRIVACY_ITEMS } from "@/lib/site-data";

export function PrivacySection() {
  return (
    <section
      id="privacy"
      data-theme="dark"
      className="studio-grid-dark relative border-t border-white/10 bg-[#050505] py-20 text-[#f4f4f5] sm:py-24 lg:py-32"
    >
      <div className="mx-auto max-w-[1280px] px-5 sm:px-8 lg:px-12">
        <Reveal className="grid items-center gap-10 lg:grid-cols-[1.1fr_0.9fr] lg:gap-14">
          <div className="order-2 rounded-2xl border border-[#262626] bg-[#0b0b0b] p-5 shadow-[0_24px_64px_rgba(0,0,0,0.65)] sm:p-6 lg:order-1">
            <ul className="divide-y divide-white/10">
              {PRIVACY_ITEMS.map((item) => (
                <li
                  key={item.title}
                  className="flex flex-col justify-between gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-start"
                >
                  <div>
                    <h3 className="font-display text-[15px] font-semibold text-white">
                      {item.title}
                    </h3>
                    <p className="mt-1 text-[13px] leading-relaxed text-[var(--ink-muted-dark)]">
                      {item.detail}
                    </p>
                  </div>
                  <span className="inline-flex w-fit shrink-0 items-center rounded-full border border-[#333333] bg-[#141414] px-3 py-1 font-mono text-[11px] text-[#f4f4f5]">
                    {item.badge}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="order-1 lg:order-2">
            <span className="mb-4 inline-flex items-center rounded-full border border-[#262626] bg-white/[0.04] px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--ink-muted-dark)]">
              / 04 · Privacy by Design
            </span>
            <h2 className="font-display text-[clamp(2rem,3.6vw,3.15rem)] leading-[1.06] font-semibold tracking-[-0.035em] text-white">
              RAM-only audio. Zero telemetry. Your key.
            </h2>
            <p className="mt-4 max-w-[50ch] text-[15.5px] leading-[1.65] text-[var(--ink-muted-dark)]">
              No background update beacons, no crash reporters, and no plaintext
              config secrets. Run local diagnostics anytime to verify mic, paste
              tools, and Wayland portals without touching the network.
            </p>

            <div className="mt-6 flex items-center justify-between gap-3 rounded-xl border border-[#262626] bg-[#0b0b0b] px-4 py-3">
              <code className="font-mono text-xs text-[#f5f5f5]">
                brevox --diagnose
              </code>
              <CopyButton text="brevox --diagnose" />
            </div>

            <div className="mt-6">
              <a
                href={LINKS.privacy}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-[#333333] bg-[#0f0f0f] px-6 py-3 text-sm font-medium text-[#f4f4f5] transition-all hover:-translate-y-px hover:border-white"
              >
                <span>Read Privacy Architecture</span>
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </a>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
