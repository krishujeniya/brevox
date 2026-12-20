"use client";

import { ChevronLeft, ChevronRight, Mic } from "lucide-react";
import { PROMPT_MODES } from "@/lib/site-data";
import "./usecase-carousel.css";

export const UC_SLIDE_COUNT = PROMPT_MODES.length;

/* Spoken phrases that produce each formatted output — the "realtime" half
   of the use-case story shown inside every screenshot. */
const TRANSCRIPTS = [
  "add wal mode and pooling to the sync worker",
  "enable sqlite wal in db.rs then run cargo test",
  "wayland paste drops the first two characters on sway",
  "dictate this verbatim, no restructuring please",
  "summarize scope, risk and verification for this pr",
];

type Line = { text: string; kind: "h" | "li" | "p" | "meta" };

function outputLines(output: string): Line[] {
  return output
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0)
    .map((t) => {
      if (t.startsWith("## ")) return { text: t.slice(3), kind: "h" as const };
      if (t.startsWith("- ")) return { text: t.slice(2), kind: "li" as const };
      if (t.startsWith("[")) return { text: t, kind: "meta" as const };
      return { text: t, kind: "p" as const };
    });
}

type Props = {
  rootRef: React.RefObject<HTMLDivElement | null>;
  onDot: (index: number) => void;
  onStep: (dir: 1 | -1) => void;
};

export function UseCaseCarousel({ rootRef, onDot, onStep }: Props) {
  return (
    <div className="uc" ref={rootRef}>
      <p className="uc-kicker">/ 03 · Real-time Use Cases</p>
      <div className="uc-viewport">
        <div className="uc-track">
          {PROMPT_MODES.map((mode, i) => {
            const lines = outputLines(mode.output);
            return (
              <figure className="uc-slide" key={mode.id}>
                <div className="uc-shot">
                  <div className="uc-shot-bar">
                    <span className="uc-dots3" aria-hidden="true">
                      <i />
                      <i />
                      <i />
                    </span>
                    <span className="uc-shot-tab">brevox — {mode.title}</span>
                    <span className="uc-live">
                      <i aria-hidden="true" />
                      LIVE
                    </span>
                  </div>
                  <div className="uc-shot-body">
                    <div className="uc-voice">
                      <Mic size={13} strokeWidth={2} aria-hidden="true" />
                      <span className="uc-voice-text">
                        “{TRANSCRIPTS[i] ?? mode.description}”
                      </span>
                      <span className="uc-wave" aria-hidden="true">
                        <i />
                        <i />
                        <i />
                        <i />
                        <i />
                      </span>
                    </div>
                    <div className="uc-doc">
                      {lines.map((l, j) => (
                        <p key={j} className={`uc-line uc-line--${l.kind}`}>
                          {l.text}
                        </p>
                      ))}
                    </div>
                  </div>
                </div>
                <figcaption className="uc-caption">
                  <span className="uc-num">{mode.num}</span>
                  <span className="uc-title">{mode.title}</span>
                  <span className="uc-desc">{mode.description}</span>
                </figcaption>
              </figure>
            );
          })}
        </div>
      </div>
      <div className="uc-controls">
        <button
          type="button"
          className="uc-arrow"
          onClick={() => onStep(-1)}
          aria-label="Previous use case"
        >
          <ChevronLeft size={16} strokeWidth={2.2} aria-hidden="true" />
        </button>
        <div className="uc-dots" role="group" aria-label="Use case slides">
          {PROMPT_MODES.map((m, i) => (
            <button
              key={m.id}
              type="button"
              className="uc-dot"
              aria-label={`Show ${m.title} use case`}
              onClick={() => onDot(i)}
            />
          ))}
        </div>
        <div className="uc-progress" aria-hidden="true">
          <i />
        </div>
        <button
          type="button"
          className="uc-arrow"
          onClick={() => onStep(1)}
          aria-label="Next use case"
        >
          <ChevronRight size={16} strokeWidth={2.2} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
