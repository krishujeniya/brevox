"use client";

import { useState } from "react";
import { CopyButton } from "@/components/CopyButton";
import { Reveal } from "@/components/Reveal";
import { PROMPT_MODES } from "@/lib/site-data";

export function ModesSection() {
  const [activeId, setActiveId] = useState<string>(PROMPT_MODES[0].id);
  const activeMode =
    PROMPT_MODES.find((mode) => mode.id === activeId) ?? PROMPT_MODES[0];

  function handleKeyDown(
    event: React.KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) {
    let nextIndex = index;
    if (event.key === "ArrowDown" || event.key === "ArrowRight") {
      nextIndex = (index + 1) % PROMPT_MODES.length;
    } else if (event.key === "ArrowUp" || event.key === "ArrowLeft") {
      nextIndex = (index - 1 + PROMPT_MODES.length) % PROMPT_MODES.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = PROMPT_MODES.length - 1;
    } else {
      return;
    }
    event.preventDefault();
    const next = PROMPT_MODES[nextIndex];
    setActiveId(next.id);
    document.getElementById(`mode-tab-${next.id}`)?.focus();
  }

  return (
    <section
      id="modes"
      data-theme="light"
      className="studio-grid-light relative border-t border-[var(--line-light)] bg-[var(--bg-light)] py-20 text-[var(--ink-dark)] sm:py-24 lg:py-32"
    >
      <div className="mx-auto max-w-[1280px] px-5 sm:px-8 lg:px-12">
        <Reveal className="grid items-center gap-10 lg:grid-cols-[0.88fr_1.12fr] lg:gap-14">
          <div>
            <span className="mb-4 inline-flex items-center rounded-full border border-[var(--line-light)] bg-white px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--ink-muted-light)]">
              / 03 · 5 Prompt Modes
            </span>
            <h2 className="font-display text-[clamp(2rem,3.6vw,3.15rem)] leading-[1.06] font-semibold tracking-[-0.035em] text-[#050505]">
              Formatted for how you actually work.
            </h2>
            <p className="mt-4 max-w-[50ch] text-[15.5px] leading-[1.65] text-[var(--ink-muted-light)]">
              Switch modes instantly from the system tray or CLI—from dense CLI
              Agent blocks and structured Bug Reports to verbatim Clean
              Dictation or your own Custom instructions.
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              <span className="rounded-full border border-[var(--line-light)] bg-white px-3 py-1.5 font-mono text-xs text-[#050505]">
                Esc to cancel
              </span>
              <span className="rounded-full border border-[var(--line-light)] bg-white px-3 py-1.5 font-mono text-xs text-[#050505]">
                Last 20 local history
              </span>
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-[var(--line-light)] bg-white shadow-[0_22px_54px_rgba(5,5,5,0.06)]">
            <div role="tablist" aria-label="Brevox prompt modes" className="flex flex-col">
              {PROMPT_MODES.map((mode, idx) => {
                const selected = mode.id === activeId;
                return (
                  <button
                    key={mode.id}
                    id={`mode-tab-${mode.id}`}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    aria-controls={`mode-panel-${mode.id}`}
                    tabIndex={selected ? 0 : -1}
                    onClick={() => setActiveId(mode.id)}
                    onKeyDown={(e) => handleKeyDown(e, idx)}
                    className={`flex w-full items-center justify-between gap-3 border-b border-[var(--line-light)] px-5 py-3.5 text-left transition-colors ${
                      selected
                        ? "bg-[#050505] text-white"
                        : "bg-white text-[#050505] hover:bg-[#f2f2f2]"
                    }`}
                  >
                    <span className="inline-flex items-center gap-3">
                      <span className="font-mono text-[11px] opacity-60">
                        {mode.num}
                      </span>
                      <span className="font-display text-[15px] font-semibold">
                        {mode.title}
                      </span>
                    </span>
                    <span className="hidden text-xs opacity-75 sm:inline">
                      {mode.description}
                    </span>
                  </button>
                );
              })}
            </div>

            <div
              id={`mode-panel-${activeMode.id}`}
              role="tabpanel"
              aria-labelledby={`mode-tab-${activeMode.id}`}
              className="relative bg-[#f7f7f7] p-5"
            >
              <div className="mb-3 flex items-center justify-between gap-3">
                <span className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-[var(--ink-muted-light)]">
                  Sample Output · {activeMode.title}
                </span>
                <CopyButton text={activeMode.output} />
              </div>
              <pre className="min-h-[116px] whitespace-pre-wrap font-mono text-xs leading-relaxed text-[#050505]">
                {activeMode.output}
              </pre>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
