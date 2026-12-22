"use client";

import { useEffect, useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { PROMPT_MODES } from "@/lib/site-data";
import "./usecase-carousel.css";

/* Real screenshots mapped in order to the first four prompt modes
   (Custom has no capture yet — carousel stays at 4 slides). */
const SLIDES = PROMPT_MODES.slice(0, 4).map((mode, i) => {
  const n = i + 1;
  return {
    ...mode,
    img: `/images/usecases/usecase-${n}.png`,
    webpSrcSet: `/images/usecases/usecase-${n}-640.webp 640w, /images/usecases/usecase-${n}-1280.webp 1280w, /images/usecases/usecase-${n}.webp 1920w`,
    avifSrcSet: `/images/usecases/usecase-${n}-640.avif 640w, /images/usecases/usecase-${n}-1280.avif 1280w, /images/usecases/usecase-${n}.avif 1920w`,
  };
});

const SLIDE_SIZES = "(max-width: 767px) 92vw, min(860px, 85vw)";

export const UC_SLIDE_COUNT = SLIDES.length;

type Props = {
  rootRef: React.RefObject<HTMLDivElement | null>;
  viewportRef?: React.RefObject<HTMLDivElement | null>;
  trackRef?: React.RefObject<HTMLDivElement | null>;
  progressBarRef?: React.RefObject<HTMLElement | null>;
  controlsRef?: React.RefObject<HTMLDivElement | null>;
  statusRef?: React.RefObject<HTMLParagraphElement | null>;
  onDot: (index: number) => void;
  onStep: (dir: 1 | -1) => void;
};

export function UseCaseCarousel({
  rootRef,
  viewportRef,
  trackRef,
  progressBarRef,
  controlsRef,
  statusRef,
  onDot,
  onStep,
}: Props) {
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);

  // Pre-decode all carousel bitmaps once during idle so fast scrolls never stall mid-beat.
  useEffect(() => {
    const track = trackRef?.current;
    if (!track) return;
    let cancelled = false;
    const decodeSlides = () => {
      if (cancelled) return;
      const imgs = track.querySelectorAll<HTMLImageElement>("img");
      for (const img of imgs) {
        if (typeof img.decode === "function") {
          void img.decode().catch(() => {});
        }
      }
    };
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof w.requestIdleCallback === "function") {
      const id = w.requestIdleCallback(decodeSlides, { timeout: 1500 });
      return () => {
        cancelled = true;
        w.cancelIdleCallback?.(id);
      };
    }
    const timer = window.setTimeout(decodeSlides, 250);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [trackRef]);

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
    <section
      className="uc"
      ref={rootRef}
      role="region"
      aria-roledescription="carousel"
      aria-label="Use cases"
    >
      <div
        className="uc-viewport"
        ref={viewportRef}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => {
          swipeStartRef.current = null;
        }}
      >
        <div className="uc-track" ref={trackRef}>
          {SLIDES.map((mode, i) => (
            <div
              className="uc-slide"
              key={mode.id}
              role="group"
              aria-roledescription="slide"
              aria-label={`${i + 1} of ${SLIDES.length}`}
            >
              <div className="uc-shot">
                <picture>
                  <source srcSet={mode.avifSrcSet} sizes={SLIDE_SIZES} type="image/avif" />
                  <source srcSet={mode.webpSrcSet} sizes={SLIDE_SIZES} type="image/webp" />
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    className="uc-shot-img"
                    src={mode.img}
                    alt={`${mode.title} — Brevox live dictation screenshot`}
                    width={1920}
                    height={1080}
                    loading="eager"
                    fetchPriority="low"
                    decoding="async"
                  />
                </picture>
              </div>
            </div>
          ))}
        </div>
      </div>
      <p className="sr-only" role="status" aria-live="polite" ref={statusRef} />
      <div className="uc-controls" ref={controlsRef}>
        <button
          type="button"
          className="uc-arrow uc-arrow--prev"
          onClick={() => onStep(-1)}
          aria-label="Previous use case"
        >
          <ChevronLeft size={16} strokeWidth={2.2} aria-hidden="true" />
        </button>
        <div className="uc-dots" role="group" aria-label="Choose a slide">
          {SLIDES.map((m, i) => (
            <button
              key={m.id}
              type="button"
              className="uc-dot"
              aria-label={`Slide ${i + 1}: ${m.title}`}
              aria-current={i === 0 ? "true" : undefined}
              onClick={() => onDot(i)}
            />
          ))}
        </div>
        <div className="uc-progress" aria-hidden="true">
          <i ref={progressBarRef} />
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
    </section>
  );
}
