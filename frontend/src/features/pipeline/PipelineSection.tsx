"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, RotateCcw } from "lucide-react";
import { Reveal } from "@/components/Reveal";
import { LINKS, PIPELINE_STAGES, VERSION_LABEL } from "@/lib/site-data";
import { useInstallDialog } from "@/features/install/InstallProvider";

export function PipelineSection() {
  const { openInstall } = useInstallDialog();
  const [activeStep, setActiveStep] = useState(PIPELINE_STAGES.length - 1);
  const [view, setView] = useState<"console" | "diagram">("console");
  const timersRef = useRef<Array<ReturnType<typeof setTimeout>>>([]);

  const clearTimers = () => {
    for (const id of timersRef.current) clearTimeout(id);
    timersRef.current = [];
  };

  useEffect(() => {
    return () => clearTimers();
  }, []);

  function replayPipeline() {
    setView("console");
    clearTimers();
    setActiveStep(0);
    PIPELINE_STAGES.forEach((_, idx) => {
      if (idx === 0) return;
      const tid = setTimeout(() => setActiveStep(idx), idx * 800);
      timersRef.current.push(tid);
    });
  }

  function selectStep(idx: number) {
    clearTimers();
    setActiveStep(idx);
  }

  const currentStage = PIPELINE_STAGES[activeStep] ?? PIPELINE_STAGES[3];

  return (
    <section
      id="pipeline"
      data-theme="dark"
      className="studio-grid-dark relative overflow-hidden border-t border-white/10 bg-[#050505] py-20 text-[#f4f4f5] sm:py-24 lg:py-32"
    >
      <div className="mx-auto max-w-[1280px] px-5 sm:px-8 lg:px-12">
        <Reveal className="grid items-center gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-14">
          <div>
            <span className="mb-4 inline-flex items-center rounded-full border border-[#262626] bg-white/[0.04] px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--ink-muted-dark)]">
              / 02 · Two-Stage Pipeline
            </span>
            <h2 className="font-display text-[clamp(2rem,3.6vw,3.15rem)] leading-[1.06] font-semibold tracking-[-0.035em] text-white">
              Real-time speech to structured Markdown.
            </h2>
            <p className="mt-4 max-w-[50ch] text-[15.5px] leading-[1.65] text-[var(--ink-muted-dark)]">
              Stage 1 streams 16 kHz PCM audio over{" "}
              <strong className="font-medium text-white">Gemini Live WS</strong>{" "}
              with automatic batch fallback. Stage 2 restructures raw speech
              through{" "}
              <strong className="font-medium text-white">
                Gemini Flash Lite
              </strong>{" "}
              and hands the result straight to the native paste engine.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => openInstall()}
                className="inline-flex shrink-0 items-center whitespace-nowrap rounded-full border border-white bg-white px-6 py-3 text-sm font-medium text-[#050505] transition-all hover:-translate-y-px hover:opacity-90"
              >
                Download {VERSION_LABEL}
              </button>
              <a
                href={LINKS.gettingStarted}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-[#333333] bg-[#0f0f0f] px-6 py-3 text-sm font-medium text-[#f4f4f5] transition-all hover:-translate-y-px hover:border-white"
              >
                <span>Getting Started</span>
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </a>
            </div>
          </div>

          <div className="rounded-2xl border border-[#262626] bg-[#0b0b0b] p-5 shadow-[0_24px_64px_rgba(0,0,0,0.65)] sm:p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3.5">
              <div
                role="group"
                aria-label="Pipeline view"
                className="inline-flex rounded-full border border-[#262626] bg-[#050505] p-0.5 font-mono text-[11px]"
              >
                <button
                  type="button"
                  onClick={() => setView("console")}
                  aria-pressed={view === "console"}
                  className={`rounded-full px-3 py-1 transition-colors ${
                    view === "console"
                      ? "bg-white text-[#050505]"
                      : "text-[var(--ink-muted-dark)] hover:text-white"
                  }`}
                >
                  Interactive
                </button>
                <button
                  type="button"
                  onClick={() => setView("diagram")}
                  aria-pressed={view === "diagram"}
                  className={`rounded-full px-3 py-1 transition-colors ${
                    view === "diagram"
                      ? "bg-white text-[#050505]"
                      : "text-[var(--ink-muted-dark)] hover:text-white"
                  }`}
                >
                  Diagram
                </button>
              </div>

              <button
                type="button"
                onClick={replayPipeline}
                className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-[#333333] bg-[#141414] px-3.5 py-1.5 font-mono text-[11px] text-[#f4f4f5] transition-colors hover:border-white hover:bg-[#1e1e1e]"
              >
                <RotateCcw className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>Replay Pipeline</span>
              </button>
            </div>

            {view === "console" ? (
              <>
                <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {PIPELINE_STAGES.map((stage, idx) => {
                    const isLit = idx <= activeStep;
                    const isCurrent = idx === activeStep;
                    return (
                      <button
                        key={stage.step}
                        type="button"
                        onClick={() => selectStep(idx)}
                        aria-pressed={isCurrent}
                        className={`rounded-xl border px-2.5 py-2.5 text-center transition-all ${
                          isLit
                            ? "border-white bg-[#161616] text-white"
                            : "border-[#262626] bg-[#080808] text-[var(--ink-muted-dark)] hover:border-[#444444]"
                        }`}
                      >
                        <span className="mb-1 block font-mono text-[10px] text-[var(--ink-muted-dark)]">
                          {stage.step}
                        </span>
                        <span className="block text-xs leading-tight font-medium">
                          {stage.name}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div
                  aria-live="polite"
                  className="min-h-[156px] rounded-xl border border-[#262626] bg-[#050505] p-4 font-mono text-xs leading-relaxed text-[#f5f5f5]"
                >
                  <span className="mb-2 block text-[10.5px] uppercase tracking-[0.08em] text-[var(--ink-muted-dark)]">
                    {currentStage.label}
                  </span>
                  <pre className="whitespace-pre-wrap font-mono text-xs leading-relaxed">
                    {currentStage.output}
                  </pre>
                </div>
              </>
            ) : (
              <div className="overflow-hidden rounded-xl border border-[#262626] bg-[#050505]">
                <Image
                  src="/images/brevox-how-it-works.png"
                  alt="How Brevox Works: Mic Input to Gemini Live WS to Gemini Flash Lite to Paste Engine"
                  width={1280}
                  height={720}
                  className="h-auto w-full"
                />
              </div>
            )}
          </div>
        </Reveal>
      </div>
    </section>
  );
}
