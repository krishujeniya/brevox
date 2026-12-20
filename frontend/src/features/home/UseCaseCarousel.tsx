"use client";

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
  return (
    <div className="uc" ref={rootRef}>
      <div className="uc-viewport">
        <div className="uc-track">
          {SLIDES.map((mode) => (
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
              <figcaption className="uc-caption">
                <span className="uc-num">{mode.num}</span>
                <span className="uc-title">{mode.title}</span>
                <span className="uc-desc">{mode.description}</span>
              </figcaption>
            </figure>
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
