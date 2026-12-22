"use client";

import { useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { PROMPT_MODES } from "@/lib/site-data";
import "./usecase-carousel.css";

/* Real screenshots mapped in order to the first four prompt modes
   (Custom has no capture yet — carousel stays at 4 slides). */
const SLIDES = PROMPT_MODES.slice(0, 4).map((mode, i) => ({
  ...mode,
  img: `/images/usecases/usecase-${i + 1}.png`,
}));

export const UC_SLIDE_COUNT = SLIDES.length;

type Props = {
  rootRef: React.RefObject<HTMLDivElement | null>;
  onDot: (index: number) => void;
  onStep: (dir: 1 | -1) => void;
};

export function UseCaseCarousel({ rootRef, onDot, onStep }: Props) {
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);

  const handlePointerDown = (ev: React.PointerEvent<HTMLDivElement>) => {
    if (ev.pointerType !== "touch") return;
    swipeStartRef.current = { x: ev.clientX, y: ev.clientY };
  };

  const handlePointerUp = (ev: React.PointerEvent<HTMLDivElement>) => {
    const start = swipeStartRef.current;
    swipeStartRef.current = null;
    if (!start || ev.pointerType !== "touch") return;
    const dx = ev.clientX - start.x;
    const dy = ev.clientY - start.y;
    if (Math.abs(dx) >= 40 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      onStep(dx < 0 ? 1 : -1);
    }
  };

  return (
    <div className="uc" ref={rootRef}>
      <div
        className="uc-viewport"
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => {
          swipeStartRef.current = null;
        }}
      >
        <div className="uc-track">
          {SLIDES.map((mode) => (
            <div className="uc-slide" key={mode.id}>
              <div className="uc-shot">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  className="uc-shot-img"
                  src={mode.img}
                  alt={`${mode.title} — Brevox live dictation screenshot`}
                  width={1920}
                  height={1080}
                  decoding="async"
                />
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="uc-controls">
        <button
          type="button"
          className="uc-arrow uc-arrow--prev"
          onClick={() => onStep(-1)}
          aria-label="Previous use case"
        >
          <ChevronLeft size={16} strokeWidth={2.2} aria-hidden="true" />
        </button>
        <div className="uc-dots" role="group" aria-label="Use case slides">
          {SLIDES.map((m, i) => (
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
          className="uc-arrow uc-arrow--next"
          onClick={() => onStep(1)}
          aria-label="Next use case"
        >
          <ChevronRight size={16} strokeWidth={2.2} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
