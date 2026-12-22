"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";
import "@/app/original-stage.css";
import { copyTextToClipboard } from "@/lib/clipboard";
import { usePlatformTarget } from "@/lib/platform-download";
import { LINKS, PROMPT_MODES, VERSION_LABEL } from "@/lib/site-data";
import { PipelineDiagram } from "./PipelineDiagram";
import { UC_SLIDE_COUNT, UseCaseCarousel } from "./UseCaseCarousel";

const clamp = (v: number, lo: number, hi: number) =>
  v < lo ? lo : v > hi ? hi : v;

/* Beat-3 carousel scroll window (inside #copy-3 full-opacity plateau 0.45–0.545). */
const UC_P0 = 0.452;
const UC_P1 = 0.542;
const smoothstep = (e0: number, e1: number, x: number) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};
const bandFade = (
  p: number,
  inStart: number,
  inEnd: number,
  outStart: number | null,
  outEnd: number | null,
) => {
  if (p <= inStart) return 0;
  if (p < inEnd) return smoothstep(inStart, inEnd, p);
  if (outStart == null || outEnd == null) return 1;
  if (p <= outStart) return 1;
  if (p < outEnd) return 1 - smoothstep(outStart, outEnd, p);
  return 0;
};

export function OriginalHome() {
  const target = usePlatformTarget();

  const rootRef = useRef<HTMLDivElement | null>(null);
  const headerRef = useRef<HTMLElement | null>(null);
  const railRef = useRef<HTMLElement | null>(null);
  const scrollTrackRef = useRef<HTMLDivElement | null>(null);
  const footerRef = useRef<HTMLElement | null>(null);
  const footerWordmarkRef = useRef<HTMLDivElement | null>(null);
  const s1InteractiveRef = useRef<HTMLDivElement | null>(null);
  const pillWaveRef = useRef<HTMLSpanElement | null>(null);
  const s1WallRef = useRef<HTMLDivElement | null>(null);
  const s1TitleRef = useRef<HTMLHeadingElement | null>(null);
  const s1MidRef = useRef<HTMLDivElement | null>(null);
  const s2ContentRef = useRef<HTMLDivElement | null>(null);
  const s2RoomRef = useRef<HTMLDivElement | null>(null);
  const s2EdgeLRef = useRef<HTMLDivElement | null>(null);
  const s2EdgeRRef = useRef<HTMLDivElement | null>(null);
  const s3WallRef = useRef<HTMLDivElement | null>(null);
  const s3EdgeRRef = useRef<HTMLDivElement | null>(null);
  const s4ContentRef = useRef<HTMLDivElement | null>(null);
  const s4RoomRef = useRef<HTMLDivElement | null>(null);
  const s4EdgeLRef = useRef<HTMLDivElement | null>(null);
  const s5ContentRef = useRef<HTMLDivElement | null>(null);
  const s5TerraceRef = useRef<HTMLDivElement | null>(null);
  const s5PlinthRef = useRef<HTMLDivElement | null>(null);

  const w1PierRef = useRef<HTMLDivElement | null>(null);
  const w2DoorLRef = useRef<HTMLDivElement | null>(null);
  const w2DoorRRef = useRef<HTMLDivElement | null>(null);
  const w3SlabRef = useRef<HTMLDivElement | null>(null);
  const w4MullionRef = useRef<HTMLDivElement | null>(null);

  const ucRootRef = useRef<HTMLDivElement | null>(null);
  const ucViewportRef = useRef<HTMLDivElement | null>(null);
  const ucTrackRef = useRef<HTMLDivElement | null>(null);
  const ucProgressBarRef = useRef<HTMLElement | null>(null);
  const ucControlsRef = useRef<HTMLDivElement | null>(null);
  const ucStatusRef = useRef<HTMLParagraphElement | null>(null);
  const pipelineSvgRef = useRef<SVGSVGElement | null>(null);
  const fdRef = useRef<HTMLDivElement | null>(null);
  const latestPRef = useRef(0);
  const motionPausedRef = useRef(false);
  const lastCopyMsgRef = useRef("");

  const sceneRefs = useRef<Array<HTMLElement | null>>([null, null, null, null, null]);
  const copyRefs = useRef<Array<HTMLElement | null>>([null, null, null, null]);
  const railBtnRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const w1Ref = useRef<HTMLDivElement | null>(null);
  const w2Ref = useRef<HTMLDivElement | null>(null);
  const w3Ref = useRef<HTMLDivElement | null>(null);
  const w4Ref = useRef<HTMLDivElement | null>(null);

  const jumpToRef = useRef<(pVal: number) => void>(() => {});

  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">("idle");
  const [copyAnnouncement, setCopyAnnouncement] = useState("");
  const [motionPaused, setMotionPaused] = useState(false);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const commandRef = useRef<string>(target.oneLineCommand);

  useEffect(() => {
    motionPausedRef.current = motionPaused;
    rootRef.current?.toggleAttribute("data-motion-paused", motionPaused);
    const svg = pipelineSvgRef.current;
    if (svg) {
      try {
        if (motionPaused) svg.pauseAnimations?.();
        else if (!document.hidden && copyRefs.current[0]?.classList.contains("is-visible")) {
          svg.unpauseAnimations?.();
        }
      } catch {
        // Ignore SVG SMIL pause errors in unsupported runtimes.
      }
    }
  }, [motionPaused]);

  const reportCopy = (ok: boolean) => {
    setCopyState(ok ? "copied" : "failed");
    let msg = ok ? "Copied install command" : "Copy failed";
    if (msg === lastCopyMsgRef.current) msg += "\u00A0";
    lastCopyMsgRef.current = msg;
    setCopyAnnouncement("");
    requestAnimationFrame(() => setCopyAnnouncement(msg));
    if (copyTimerRef.current !== null) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => {
      setCopyState("idle");
      setCopyAnnouncement("");
    }, 1800);
  };

  useEffect(() => {
    commandRef.current = target.oneLineCommand;
  }, [target.oneLineCommand]);

  useEffect(() => {
    const triggerCopy = async () => {
      const ok = await copyTextToClipboard(commandRef.current);
      reportCopy(ok);
    };

    const onKeyDown = (ev: KeyboardEvent) => {
      const el = ev.target as HTMLElement | null;
      const isEditable =
        el !== null &&
        (el.tagName === "INPUT" ||
          el.tagName === "TEXTAREA" ||
          el.tagName === "SELECT" ||
          el.isContentEditable);
      if (isEditable) return;

      if ((ev.ctrlKey || ev.metaKey) && ev.shiftKey && ev.code === "Space") {
        ev.preventDefault();
        void triggerCopy();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      if (copyTimerRef.current !== null) clearTimeout(copyTimerRef.current);
    };
  }, []);

  async function handleCopyCommand() {
    const ok = await copyTextToClipboard(commandRef.current);
    reportCopy(ok);
  }

  useEffect(() => {
    const prevScrollBehavior = document.documentElement.style.scrollBehavior;
    document.documentElement.style.scrollBehavior = "auto";

    const reducedMotionMq = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reducedMotion = reducedMotionMq.matches;
    const isCoarsePointer = window.matchMedia("(pointer: coarse)").matches;
    const mdMq = window.matchMedia("(min-width: 768px)");
    const lgMq = window.matchMedia("(min-width: 960px)");
    let isMd = mdMq.matches;
    let isLg = lgMq.matches;
    const supportsCssSda =
      typeof CSS !== "undefined" &&
      typeof CSS.supports === "function" &&
      CSS.supports("(animation-timeline: view()) and (animation-range: contain 0% contain 100%)");
    let useCssSda = supportsCssSda && !reducedMotion;

    const syncSdaMode = () => {
      useCssSda = supportsCssSda && !reducedMotion;
      const mode = reducedMotion ? "reduced" : useCssSda ? "css" : "js";
      rootRef.current?.setAttribute("data-sda", mode);
    };
    syncSdaMode();

    const PTR_K = 14;
    const PTR_EPS = 0.008;
    const SCROLL_IDLE_MS = 180;
    const JUMP_DURATION_MS = 480;
    const hasScrollEnd = "onscrollend" in window;

    let targetP = 0;
    let currentP = 0;
    let latestScrollY = 0;
    let pointerTargetX = 0;
    let pointerTargetY = 0;
    let pointerX = 0;
    let pointerY = 0;
    let rafId: number | null = null;
    let scrollRafId: number | null = null;
    let jumpRafId: number | null = null;
    let expectedJumpY: number | null = null;
    let lastTickMs = 0;
    let lastScrollMs = -SCROLL_IDLE_MS;
    let scrollIdleTimer: ReturnType<typeof setTimeout> | null = null;
    let isScrolling = false;
    let disposed = false;

    const cancelJump = () => {
      expectedJumpY = null;
      if (jumpRafId !== null) {
        cancelAnimationFrame(jumpRafId);
        jumpRafId = null;
      }
    };

    // Toggle data-scrolling only on indicator controls so transitions snap without freezing animations.
    const setScrolling = (next: boolean) => {
      if (isScrolling === next) return;
      isScrolling = next;
      const targets: Array<HTMLElement | null> = [
        headerRef.current,
        railRef.current,
        ucControlsRef.current,
      ];
      for (const el of targets) {
        if (!el) continue;
        if (next) el.setAttribute("data-scrolling", "true");
        else el.removeAttribute("data-scrolling");
      }
    };

    // Cache track metrics & ignore small mobile URL-bar height churn mid-fling.
    let lastStableWidth = window.innerWidth;
    let stableViewportH = window.innerHeight;
    let trackMaxScroll = Math.max(1, stableViewportH * 6.2);
    const updateTrackMetrics = (force = false) => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      if (!force && w === lastStableWidth && Math.abs(h - stableViewportH) < 120) {
        return;
      }
      lastStableWidth = w;
      stableViewportH = h;
      const trackH = scrollTrackRef.current?.offsetHeight || h * 7.2;
      trackMaxScroll = Math.max(1, trackH - h);
    };
    updateTrackMetrics(true);

    // Direct inline style helpers with WeakMap dedupe (zero dynamic will-change thrashing).
    const lastTransform = new WeakMap<Element, string>();
    const lastOpacity = new WeakMap<Element, string>();

    const setTransform = (el: HTMLElement | null, value: string) => {
      if (!el || lastTransform.get(el) === value) return;
      lastTransform.set(el, value);
      el.style.transform = value;
    };

    const setOpacity = (el: HTMLElement | null, value: number) => {
      if (!el) return;
      const str = value <= 0.001 ? "0" : value >= 0.999 ? "1" : value.toFixed(3);
      if (lastOpacity.get(el) === str) return;
      lastOpacity.set(el, str);
      el.style.opacity = str;
    };

    const clearInlineMotionStyles = () => {
      const els: Array<HTMLElement | null> = [
        headerRef.current,
        s1WallRef.current,
        s1TitleRef.current,
        s1MidRef.current,
        s2RoomRef.current,
        s2EdgeLRef.current,
        s2EdgeRRef.current,
        s3WallRef.current,
        s3EdgeRRef.current,
        s4RoomRef.current,
        s4EdgeLRef.current,
        s5TerraceRef.current,
        s5PlinthRef.current,
        s2ContentRef.current,
        s4ContentRef.current,
        s5ContentRef.current,
        w1PierRef.current,
        w2DoorLRef.current,
        w2DoorRRef.current,
        w3SlabRef.current,
        w4MullionRef.current,
        ucTrackRef.current,
        ucProgressBarRef.current,
        ucViewportRef.current,
        fdRef.current,
        ...sceneRefs.current,
        ...copyRefs.current,
      ];
      for (const el of els) {
        if (!el) continue;
        el.style.transform = "";
        el.style.opacity = "";
        lastTransform.delete(el);
        lastOpacity.delete(el);
      }
    };

    // Cache carousel DOM nodes once on mount to avoid querySelector calls during scroll.
    const ucDots = ucRootRef.current
      ? Array.from(ucRootRef.current.querySelectorAll<HTMLButtonElement>(".uc-dot"))
      : [];
    const ucPrevBtn = ucRootRef.current?.querySelector<HTMLButtonElement>(".uc-arrow--prev") ?? null;
    const ucNextBtn = ucRootRef.current?.querySelector<HTMLButtonElement>(".uc-arrow--next") ?? null;

    const getScrollY = () =>
      window.scrollY || document.documentElement.scrollTop || document.body.scrollTop || 0;

    const computeTargetP = () => clamp(getScrollY() / trackMaxScroll, 0, 1);

    // Cached discrete DOM state so unchanged properties/classes are never rewritten mid-frame.
    const prevSceneActive = [true, false, false, false, false];
    const prevWipeActive = [false, false, false, false];
    const prevCopyVisible: Array<boolean | null> = [null, null, null, null];
    const prevCopyInteractive: Array<boolean | null> = [null, null, null, null];
    let prevHdrVisible: boolean | null = null;
    let prevInDarkScene: boolean | null = null;
    let prevHdrDark: boolean | null = null;
    let prevRailCovered: boolean | null = null;
    let prevActiveIdx = -1;
    let prevS1Inert: boolean | null = null;
    let prevUcDotIdx = -1;
    let pendingUcAnnounce: number | null = null;
    let lastAnnouncedUcIdx = -1;
    let prevPipelinePaused: boolean | null = null;
    let activePtrX = 0;
    let activePtrY = 0;

    const syncPipelineAnimations = (shouldPause: boolean) => {
      if (prevPipelinePaused === shouldPause) return;
      prevPipelinePaused = shouldPause;
      const svg = pipelineSvgRef.current;
      if (!svg) return;
      try {
        if (shouldPause) svg.pauseAnimations?.();
        else svg.unpauseAnimations?.();
      } catch {
        // Ignore SVG SMIL pause errors in unsupported runtimes.
      }
    };

    const setSceneActive = (index: number, active: boolean) => {
      const sceneEl = sceneRefs.current[index];
      if (!sceneEl || prevSceneActive[index] === active) return;
      prevSceneActive[index] = active;
      sceneEl.classList.toggle("is-active", active);
    };

    const setWipeActive = (
      index: number,
      el: HTMLElement | null,
      active: boolean,
    ) => {
      if (!el || prevWipeActive[index] === active) return;
      prevWipeActive[index] = active;
      el.classList.toggle("is-active", active);
    };

    const applyCopyBeatDiscrete = (index: number, opacity: number) => {
      const el = copyRefs.current[index];
      if (!el) return;
      const isVisible = opacity > 0.004;
      if (prevCopyVisible[index] !== isVisible) {
        prevCopyVisible[index] = isVisible;
        el.classList.toggle("is-visible", isVisible);
      }

      if (!useCssSda) {
        if (isVisible) {
          const isCenter = index === 3;
          const motion = reducedMotion ? 0 : 1;
          const yPx = (1 - opacity) * 18 * motion;
          const baseX = isCenter && isMd ? -50 : 0;
          const baseY = (isCenter && isMd) || isLg ? -50 : 0;
          const prefix = baseX !== 0 || baseY !== 0 ? `translate(${baseX}%,${baseY}%) ` : "";
          setOpacity(el, opacity);
          setTransform(el, `${prefix}translate3d(0,${yPx.toFixed(2)}px,0)`);
        } else {
          setOpacity(el, 0);
        }
      }

      const interactive = opacity > 0.45;
      if (prevCopyInteractive[index] !== interactive) {
        prevCopyInteractive[index] = interactive;
        el.classList.toggle("is-interactive", interactive);
        if (interactive) {
          el.removeAttribute("inert");
          el.removeAttribute("aria-hidden");
        } else {
          el.setAttribute("inert", "");
          el.setAttribute("aria-hidden", "true");
        }
      }
    };

    const renderPointerParallax = (p: number, px: number, py: number) => {
      if (reducedMotion || isCoarsePointer) {
        activePtrX = 0;
        activePtrY = 0;
        return;
      }
      activePtrX = px;
      activePtrY = py;
      const dx = activePtrX * 14;
      const dy = activePtrY * 10;

      if (p < 0.162) {
        setTransform(s1WallRef.current, `translate3d(${(dx * 0.35).toFixed(2)}px,${(dy * 0.25).toFixed(2)}px,0)`);
        setTransform(
          s1TitleRef.current,
          `translate(-50%,-50%) translate3d(${(dx * 0.5).toFixed(2)}px,${(dy * 0.32).toFixed(2)}px,0)`,
        );
        setTransform(
          s1MidRef.current,
          `translate3d(${(dx * 0.65).toFixed(2)}px,${(dy * 0.35).toFixed(2)}px,0)`,
        );
      }
      if (p < 0.375) {
        setTransform(s2RoomRef.current, `translate3d(${(dx * 0.35).toFixed(2)}px,${(dy * 0.25).toFixed(2)}px,0)`);
        setTransform(s2EdgeLRef.current, `translate3d(${(-dx).toFixed(2)}px,${(-dy * 0.45).toFixed(2)}px,0)`);
        setTransform(s2EdgeRRef.current, `translate3d(${dx.toFixed(2)}px,${(-dy * 0.45).toFixed(2)}px,0)`);
      }
      if (p >= 0.375 && p < 0.652) {
        setTransform(s3WallRef.current, `translate3d(${(dx * 0.3).toFixed(2)}px,${(dy * 0.2).toFixed(2)}px,0)`);
        setTransform(s3EdgeRRef.current, `translate3d(${(-dx).toFixed(2)}px,${(-dy * 0.45).toFixed(2)}px,0)`);
      }
      if (p >= 0.578 && p < 0.872) {
        setTransform(s4RoomRef.current, `translate3d(${(dx * 0.35).toFixed(2)}px,${(dy * 0.25).toFixed(2)}px,0)`);
        setTransform(s4EdgeLRef.current, `translate3d(${(-dx).toFixed(2)}px,${(-dy * 0.45).toFixed(2)}px,0)`);
      }
      if (p >= 0.798) {
        setTransform(s5TerraceRef.current, `translate3d(${(dx * 0.3).toFixed(2)}px,${(dy * 0.2).toFixed(2)}px,0)`);
        setTransform(s5PlinthRef.current, `translate3d(${(dx * 0.65).toFixed(2)}px,${(dy * 0.35).toFixed(2)}px,0)`);
      }
      if (prevCopyVisible[0] === true && isLg) {
        setTransform(fdRef.current, `translate3d(${(dx * 0.22).toFixed(2)}px,${(dy * 0.14).toFixed(2)}px,0)`);
      }
    };

    // Time/space: O(boundaries) on CSS SDA fast path; O(active) on legacy fallback.
    const render = (p: number, scrollY: number, px: number, py: number, allowPointerWrite: boolean) => {
      if (allowPointerWrite && !reducedMotion && !isCoarsePointer) {
        activePtrX = px;
        activePtrY = py;
      } else if (reducedMotion || isCoarsePointer) {
        activePtrX = 0;
        activePtrY = 0;
      }
      const hdrAlpha = smoothstep(0.04, 0.085, p);
      if (!useCssSda) {
        setOpacity(headerRef.current, hdrAlpha);
      }
      const hdrVisible = hdrAlpha > 0.05;
      if (headerRef.current && prevHdrVisible !== hdrVisible) {
        prevHdrVisible = hdrVisible;
        headerRef.current.classList.toggle("is-visible", hdrVisible);
        if (hdrVisible) {
          headerRef.current.removeAttribute("inert");
          headerRef.current.removeAttribute("aria-hidden");
        } else {
          headerRef.current.setAttribute("inert", "");
          headerRef.current.setAttribute("aria-hidden", "true");
        }
      }

      const footerPastY = scrollY - trackMaxScroll;
      const footerCoversRail = footerPastY >= stableViewportH * 0.35;
      const footerAtHeader = footerPastY >= stableViewportH - 72;
      if (railRef.current && prevRailCovered !== footerCoversRail) {
        prevRailCovered = footerCoversRail;
        railRef.current.classList.toggle("is-footer-covered", footerCoversRail);
      }

      const inDarkScene = (p >= 0.125 && p < 0.375) || (p >= 0.615 && p < 0.835);
      const hdrDark = inDarkScene || footerAtHeader;
      if (prevHdrDark !== hdrDark) {
        prevHdrDark = hdrDark;
        if (headerRef.current) {
          headerRef.current.classList.toggle("is-dark-scene", hdrDark);
          headerRef.current.classList.toggle("is-light-scene", !hdrDark);
        }
      }
      if (prevInDarkScene !== inDarkScene) {
        prevInDarkScene = inDarkScene;
        if (railRef.current) {
          railRef.current.classList.toggle("is-dark-scene", inDarkScene);
          railRef.current.classList.toggle("is-light-scene", !inDarkScene);
        }
      }

      let activeIdx = 0;
      if (p >= 0.835) activeIdx = 4;
      else if (p >= 0.615) activeIdx = 3;
      else if (p >= 0.375) activeIdx = 2;
      else if (p >= 0.125) activeIdx = 1;
      if (prevActiveIdx !== activeIdx) {
        railBtnRefs.current.forEach((btn, idx) => {
          btn?.classList.toggle("is-active", idx === activeIdx);
        });
        prevActiveIdx = activeIdx;
      }

      const s0Active = p < (reducedMotion ? 0.125 : 0.162);
      setSceneActive(0, s0Active);

      const s1Inert = p >= 0.085;
      if (s1InteractiveRef.current && prevS1Inert !== s1Inert) {
        prevS1Inert = s1Inert;
        s1InteractiveRef.current.classList.toggle("is-inert", s1Inert);
        if (s1Inert) {
          s1InteractiveRef.current.setAttribute("inert", "");
          s1InteractiveRef.current.setAttribute("aria-hidden", "true");
        } else {
          s1InteractiveRef.current.removeAttribute("inert");
          s1InteractiveRef.current.removeAttribute("aria-hidden");
        }
      }

      // On CSS SDA fast path, skip all per-frame scene/wipe/carousel transform writes.
      if (!useCssSda) {
        const dx = activePtrX * 14;
        const dy = activePtrY * 10;
        const motion = reducedMotion ? 0 : 1;
        const vw = lastStableWidth;
        const svh = stableViewportH;

        const s1Active = reducedMotion ? p >= 0.125 && p < 0.375 : p < 0.375;
        const s2Active = p >= 0.375 && p < (reducedMotion ? 0.615 : 0.652);
        const s3Active = reducedMotion ? p >= 0.615 && p < 0.835 : p >= 0.375 && p < 0.872;
        const s4Active = reducedMotion ? p >= 0.835 : p >= 0.652;

        const w1Active = !reducedMotion && p >= 0.088 && p <= 0.162;
        const w2Active = !reducedMotion && p >= 0.338 && p <= 0.412;
        const w3Active = !reducedMotion && p >= 0.578 && p <= 0.652;
        const w4Active = !reducedMotion && p >= 0.798 && p <= 0.872;

        if (s0Active) {
          const t1 = clamp(p / 0.16, 0, 1);
          const s1FadeU = clamp((p - 0.045) / 0.043, 0, 1);
          const s1Fade = 1 - s1FadeU * s1FadeU * (3 - 2 * s1FadeU);
          const s1DriftU = clamp(p / 0.088, 0, 1);
          const s1DriftPct = motion * -10 * (s1DriftU * s1DriftU * (3 - 2 * s1DriftU));
          setTransform(s1WallRef.current, `translate3d(${(dx * 0.35).toFixed(2)}px,${(dy * 0.25).toFixed(2)}px,0)`);
          setOpacity(s1TitleRef.current, s1Fade);
          setTransform(
            s1TitleRef.current,
            `translate(-50%,-50%) translate3d(${(dx * 0.5).toFixed(2)}px,${(dy * 0.32).toFixed(2)}px,0) translateY(${s1DriftPct.toFixed(3)}%)`,
          );
          setOpacity(s1MidRef.current, s1Fade);
          setTransform(
            s1MidRef.current,
            `translate3d(${(dx * 0.65).toFixed(2)}px,${(dy * 0.35 - motion * t1 * 14).toFixed(2)}px,0)`,
          );
        }

        const wt1u = clamp((p - 0.09) / 0.07, 0, 1);
        const wt1ss = wt1u * wt1u * (3 - 2 * wt1u);
        setWipeActive(0, w1Ref.current, w1Active);
        if (w1Active) {
          const w1Reach = vw * 0.5 + Math.max(vw * 0.12, 90) + 52;
          setTransform(
            w1PierRef.current,
            `translateX(-50%) translate3d(${(w1Reach * (1 - 2 * wt1ss)).toFixed(2)}px,0,0)`,
          );
        }

        setSceneActive(1, s1Active);
        if (s1Active) {
          const seamLeft = reducedMotion ? 0 : clamp(112 - 124 * wt1ss, 0, 100);
          const t2 = clamp((p - 0.09) / 0.285, 0, 1);
          const s2PartX = motion * 10.5 * t2;
          setTransform(sceneRefs.current[1], `translate3d(${seamLeft.toFixed(3)}%,0,0)`);
          setTransform(s2ContentRef.current, `translate3d(${(-seamLeft).toFixed(3)}%,0,0)`);
          setTransform(s2RoomRef.current, `translate3d(${(dx * 0.35).toFixed(2)}px,${(dy * 0.25).toFixed(2)}px,0)`);
          setTransform(
            s2EdgeLRef.current,
            `translateX(${(-s2PartX).toFixed(3)}vw) translate3d(${(-dx).toFixed(2)}px,${(-dy * 0.45).toFixed(2)}px,0)`,
          );
          setTransform(
            s2EdgeRRef.current,
            `translateX(${s2PartX.toFixed(3)}vw) translate3d(${dx.toFixed(2)}px,${(-dy * 0.45).toFixed(2)}px,0)`,
          );
        }

        setWipeActive(1, w2Ref.current, w2Active);
        if (w2Active) {
          const wt2 = clamp((p - 0.34) / 0.07, 0, 1);
          const w2In = smoothstep(0, 0.4, wt2);
          const w2Out = smoothstep(0.6, 1, wt2);
          const doorOffset = 102 * (1 - w2In + w2Out);
          setTransform(w2DoorLRef.current, `translate3d(${(-doorOffset).toFixed(3)}%,0,0)`);
          setTransform(w2DoorRRef.current, `translate3d(${doorOffset.toFixed(3)}%,0,0)`);
        }

        setSceneActive(2, s2Active);
        if (s2Active) {
          setTransform(s3WallRef.current, `translate3d(${(dx * 0.3).toFixed(2)}px,${(dy * 0.2).toFixed(2)}px,0)`);
          setTransform(s3EdgeRRef.current, `translate3d(${(-dx).toFixed(2)}px,${(-dy * 0.45).toFixed(2)}px,0)`);
        }

        const wt3u = clamp((p - 0.58) / 0.07, 0, 1);
        const wt3ss = wt3u * wt3u * (3 - 2 * wt3u);
        setWipeActive(2, w3Ref.current, w3Active);
        if (w3Active) {
          const w3Reach = svh * 0.5 + Math.max(svh * 0.11, 60) + 52;
          setTransform(
            w3SlabRef.current,
            `translateY(-50%) translate3d(0,${(w3Reach * (1 - 2 * wt3ss)).toFixed(2)}px,0)`,
          );
        }

        setSceneActive(3, s3Active);
        if (s3Active) {
          const seamTop = reducedMotion ? 0 : clamp(111 - 122 * wt3ss, 0, 100);
          setTransform(sceneRefs.current[3], `translate3d(0,${seamTop.toFixed(3)}%,0)`);
          setTransform(s4ContentRef.current, `translate3d(0,${(-seamTop).toFixed(3)}%,0)`);
          setTransform(s4RoomRef.current, `translate3d(${(dx * 0.35).toFixed(2)}px,${(dy * 0.25).toFixed(2)}px,0)`);
          setTransform(s4EdgeLRef.current, `translate3d(${(-dx).toFixed(2)}px,${(-dy * 0.45).toFixed(2)}px,0)`);
        }

        const wt4u = clamp((p - 0.8) / 0.07, 0, 1);
        const wt4ss = wt4u * wt4u * (3 - 2 * wt4u);
        setWipeActive(3, w4Ref.current, w4Active);
        if (w4Active) {
          const w4Reach = vw * 0.5 + Math.max(vw * 0.11, 80) + 44;
          setTransform(
            w4MullionRef.current,
            `translateX(-50%) translate3d(${(w4Reach * (2 * wt4ss - 1)).toFixed(2)}px,0,0)`,
          );
        }

        setSceneActive(4, s4Active);
        if (s4Active) {
          const seamRight = reducedMotion ? 0 : clamp(111 - 122 * wt4ss, 0, 100);
          setTransform(sceneRefs.current[4], `translate3d(${(-seamRight).toFixed(3)}%,0,0)`);
          setTransform(s5ContentRef.current, `translate3d(${seamRight.toFixed(3)}%,0,0)`);
          setTransform(s5TerraceRef.current, `translate3d(${(dx * 0.3).toFixed(2)}px,${(dy * 0.2).toFixed(2)}px,0)`);
          setTransform(s5PlinthRef.current, `translate3d(${(dx * 0.65).toFixed(2)}px,${(dy * 0.35).toFixed(2)}px,0)`);
        }
      } else if (allowPointerWrite) {
        renderPointerParallax(p, activePtrX, activePtrY);
      }

      applyCopyBeatDiscrete(0, bandFade(p, 0.165, 0.2, 0.305, 0.338));
      applyCopyBeatDiscrete(1, bandFade(p, 0.415, 0.45, 0.545, 0.578));
      applyCopyBeatDiscrete(2, bandFade(p, 0.655, 0.69, 0.765, 0.798));
      applyCopyBeatDiscrete(3, bandFade(p, 0.875, 0.91, null, null));

      if (!useCssSda && prevCopyVisible[0] === true && isLg) {
        setTransform(
          fdRef.current,
          `translate3d(${(activePtrX * 14 * 0.22).toFixed(2)}px,${(activePtrY * 10 * 0.14).toFixed(2)}px,0)`,
        );
      }

      // Pause Beat-2 SVG SMIL only when hidden, reduced motion, user-paused, or off-screen (never per scroll tick).
      syncPipelineAnimations(
        document.hidden ||
          reducedMotion ||
          motionPausedRef.current ||
          prevCopyVisible[0] !== true,
      );

      latestPRef.current = p;
      if (ucRootRef.current) {
        const ucLocal = clamp((p - UC_P0) / (UC_P1 - UC_P0), 0, 1);
        const ucSlide = ucLocal * (UC_SLIDE_COUNT - 1);
        const ucFrac = ucSlide / (UC_SLIDE_COUNT - 1);
        if (!useCssSda && prevCopyVisible[1] === true) {
          setTransform(ucTrackRef.current, `translate3d(${(-ucSlide * 100).toFixed(3)}%,0,0)`);
          setTransform(ucProgressBarRef.current, `scaleX(${ucFrac.toFixed(4)})`);
        }
        const ucDotIdx = Math.round(ucSlide);
        if (ucDotIdx !== prevUcDotIdx) {
          const isInitialSync = prevUcDotIdx === -1;
          prevUcDotIdx = ucDotIdx;
          ucRootRef.current.dataset.ucSlide = String(ucDotIdx);
          ucDots.forEach((dot, idx) => {
            if (idx === ucDotIdx) dot.setAttribute("aria-current", "true");
            else dot.removeAttribute("aria-current");
          });
          const atStart = ucDotIdx <= 0;
          const atEnd = ucDotIdx >= UC_SLIDE_COUNT - 1;
          if (ucPrevBtn) {
            const hadFocus = document.activeElement === ucPrevBtn;
            ucPrevBtn.disabled = atStart;
            ucPrevBtn.setAttribute("aria-disabled", String(atStart));
            if (atStart && hadFocus && ucNextBtn) ucNextBtn.focus();
          }
          if (ucNextBtn) {
            const hadFocus = document.activeElement === ucNextBtn;
            ucNextBtn.disabled = atEnd;
            ucNextBtn.setAttribute("aria-disabled", String(atEnd));
            if (atEnd && hadFocus && ucPrevBtn) ucPrevBtn.focus();
          }
          if (!isInitialSync) {
            pendingUcAnnounce = ucDotIdx;
          }
        }
      }
    };

    // Refresh-rate-adaptive pointer damping (60Hz / 120Hz / 144Hz); idle only.
    const tick = (now: number) => {
      rafId = null;
      if (disposed || document.hidden) {
        lastTickMs = 0;
        return;
      }

      const hasPrevTick = lastTickMs > 0;
      const dt = hasPrevTick ? Math.min(0.05, Math.max(0.002, (now - lastTickMs) / 1000)) : 0;
      lastTickMs = now;

      currentP = targetP;
      const gatePointer = isScrolling || now - lastScrollMs < SCROLL_IDLE_MS;
      let ptrSettled = true;
      if (!reducedMotion && !isCoarsePointer && !gatePointer) {
        if (hasPrevTick) {
          const dpx = pointerTargetX - pointerX;
          const dpy = pointerTargetY - pointerY;
          const ptrAlpha = 1 - Math.exp(-PTR_K * dt);
          pointerX += dpx * ptrAlpha;
          pointerY += dpy * ptrAlpha;
        }
        ptrSettled =
          hasPrevTick &&
          Math.abs(pointerTargetX - pointerX) <= PTR_EPS &&
          Math.abs(pointerTargetY - pointerY) <= PTR_EPS;
        if (ptrSettled) {
          pointerX = pointerTargetX;
          pointerY = pointerTargetY;
        }
      }

      const settled = gatePointer || ptrSettled;
      if (settled) {
        lastTickMs = 0;
      }

      if (!gatePointer) {
        renderPointerParallax(currentP, pointerX, pointerY);
      }

      if (!disposed && !settled) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const schedule = () => {
      if (rafId === null && !disposed && !document.hidden) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const settleScroll = () => {
      if (scrollIdleTimer !== null) {
        clearTimeout(scrollIdleTimer);
        scrollIdleTimer = null;
      }
      setScrolling(false);
      if (
        pendingUcAnnounce !== null &&
        prevCopyVisible[1] === true &&
        pendingUcAnnounce !== lastAnnouncedUcIdx &&
        ucStatusRef.current
      ) {
        lastAnnouncedUcIdx = pendingUcAnnounce;
        const title = PROMPT_MODES[pendingUcAnnounce]?.title ?? "";
        ucStatusRef.current.textContent = `Slide ${pendingUcAnnounce + 1} of ${UC_SLIDE_COUNT}${title ? `: ${title}` : ""}`;
      }
      pendingUcAnnounce = null;
      if (
        !reducedMotion &&
        !isCoarsePointer &&
        (Math.abs(pointerTargetX - pointerX) > PTR_EPS ||
          Math.abs(pointerTargetY - pointerY) > PTR_EPS)
      ) {
        schedule();
      }
    };

    // Always pair native scrollend with a safety idle timer so touchpad inertia never locks data-scrolling.
    const checkScrollIdle = () => {
      scrollIdleTimer = null;
      const remaining = SCROLL_IDLE_MS - (performance.now() - lastScrollMs);
      if (remaining > 1) {
        scrollIdleTimer = setTimeout(checkScrollIdle, remaining);
      } else {
        settleScroll();
      }
    };

    const bumpScrollActivity = () => {
      lastScrollMs = performance.now();
      setScrolling(true);
      if (scrollIdleTimer !== null) clearTimeout(scrollIdleTimer);
      scrollIdleTimer = setTimeout(checkScrollIdle, SCROLL_IDLE_MS);
    };

    // One-shot easeOutCubic animation locked strictly to the vsync rAF timestamp clock.
    jumpToRef.current = (pVal: number) => {
      cancelJump();
      const clamped = clamp(pVal, 0, 1);
      const destY = clamped * trackMaxScroll;
      const startY = getScrollY();
      if (reducedMotion || Math.abs(destY - startY) < 2) {
        latestScrollY = Math.round(destY);
        targetP = clamped;
        currentP = clamped;
        window.scrollTo({ top: latestScrollY, behavior: "auto" });
        render(currentP, latestScrollY, 0, 0, false);
        settleScroll();
        return;
      }
      let startTime = 0;
      const stepJump = (now: number) => {
        jumpRafId = null;
        if (disposed || document.hidden) return;
        if (startTime === 0) startTime = now;
        const u = clamp((now - startTime) / JUMP_DURATION_MS, 0, 1);
        const eased = 1 - Math.pow(1 - u, 3);
        const nextY = startY + (destY - startY) * eased;
        const roundedY = Math.round(nextY);
        expectedJumpY = roundedY;
        latestScrollY = roundedY;
        window.scrollTo({ top: roundedY, behavior: "auto" });
        targetP = clamp(roundedY / trackMaxScroll, 0, 1);
        currentP = targetP;
        if (!useCssSda) {
          bumpScrollActivity();
        }
        render(currentP, latestScrollY, pointerX, pointerY, false);
        if (u < 1) {
          jumpRafId = requestAnimationFrame(stepJump);
        } else {
          expectedJumpY = null;
          settleScroll();
        }
      };
      jumpRafId = requestAnimationFrame(stepJump);
    };

    // Strict single rAF coalescing — discrete boundary updates only in CSS SDA mode.
    const flushScroll = () => {
      scrollRafId = null;
      if (disposed || document.hidden) return;
      targetP = clamp(latestScrollY / trackMaxScroll, 0, 1);
      currentP = targetP;
      render(currentP, latestScrollY, pointerX, pointerY, false);
    };

    const onScroll = () => {
      const y = getScrollY();
      latestScrollY = y;
      if (jumpRafId !== null && expectedJumpY !== null) {
        if (Math.abs(y - expectedJumpY) <= 4) {
          expectedJumpY = null;
          return;
        }
        cancelJump();
      }
      bumpScrollActivity();
      if (scrollRafId === null) {
        scrollRafId = requestAnimationFrame(flushScroll);
      }
    };

    const onScrollEnd = () => {
      latestScrollY = getScrollY();
      targetP = clamp(latestScrollY / trackMaxScroll, 0, 1);
      currentP = targetP;
      render(currentP, latestScrollY, pointerX, pointerY, false);
      settleScroll();
    };

    const onUserScrollIntent = () => {
      cancelJump();
    };

    const onNavKeyDown = (ev: KeyboardEvent) => {
      if (
        ev.key === "ArrowUp" ||
        ev.key === "ArrowDown" ||
        ev.key === "PageUp" ||
        ev.key === "PageDown" ||
        ev.key === "Home" ||
        ev.key === "End" ||
        ev.key === " "
      ) {
        cancelJump();
      }
    };

    const onResize = () => {
      updateTrackMetrics();
      latestScrollY = getScrollY();
      targetP = computeTargetP();
      currentP = targetP;
      render(currentP, latestScrollY, pointerX, pointerY, false);
    };

    const onBreakpointChange = () => {
      isMd = mdMq.matches;
      isLg = lgMq.matches;
      if (!isLg) setTransform(fdRef.current, "");
      render(currentP, latestScrollY, pointerX, pointerY, false);
    };

    const onPointerMove = (ev: PointerEvent) => {
      if (document.hidden || isScrolling || performance.now() - lastScrollMs < SCROLL_IDLE_MS) {
        return;
      }
      pointerTargetX = (ev.clientX / window.innerWidth) * 2 - 1;
      pointerTargetY = (ev.clientY / window.innerHeight) * 2 - 1;
      schedule();
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        cancelJump();
        if (rafId !== null) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
        if (scrollRafId !== null) {
          cancelAnimationFrame(scrollRafId);
          scrollRafId = null;
        }
        lastTickMs = 0;
        setScrolling(false);
        rootRef.current?.classList.add("is-doc-hidden");
        syncPipelineAnimations(true);
      } else {
        rootRef.current?.classList.remove("is-doc-hidden");
        latestScrollY = getScrollY();
        targetP = computeTargetP();
        currentP = targetP;
        lastTickMs = 0;
        render(currentP, latestScrollY, pointerX, pointerY, false);
      }
    };

    let io: IntersectionObserver | null = null;
    const mountFooterWordmarkObserver = () => {
      io?.disconnect();
      io = null;
      if (footerWordmarkRef.current && "IntersectionObserver" in window && !reducedMotion) {
        document.documentElement.classList.add("has-motion");
        io = new IntersectionObserver(
          (entries) => {
            for (const entry of entries) {
              footerWordmarkRef.current?.classList.toggle("in-view", entry.isIntersecting);
            }
          },
          { threshold: 0.25 },
        );
        io.observe(footerWordmarkRef.current);
      } else {
        document.documentElement.classList.remove("has-motion");
        footerWordmarkRef.current?.classList.add("in-view");
      }
    };

    const onMotionPrefChange = (ev: MediaQueryListEvent) => {
      reducedMotion = ev.matches;
      syncSdaMode();
      clearInlineMotionStyles();
      if (reducedMotion) {
        cancelJump();
        pointerTargetX = 0;
        pointerTargetY = 0;
        pointerX = 0;
        pointerY = 0;
        activePtrX = 0;
        activePtrY = 0;
        window.removeEventListener("pointermove", onPointerMove);
      } else if (!isCoarsePointer) {
        window.addEventListener("pointermove", onPointerMove, { passive: true });
      }
      mountFooterWordmarkObserver();
      render(targetP, latestScrollY, pointerX, pointerY, false);
    };

    reducedMotionMq.addEventListener("change", onMotionPrefChange);
    mdMq.addEventListener("change", onBreakpointChange);
    lgMq.addEventListener("change", onBreakpointChange);
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("scroll", onScroll, { passive: true });
    if (hasScrollEnd) {
      window.addEventListener("scrollend", onScrollEnd, { passive: true });
    }
    window.addEventListener("wheel", onUserScrollIntent, { passive: true });
    window.addEventListener("touchstart", onUserScrollIntent, { passive: true });
    window.addEventListener("keydown", onNavKeyDown);
    window.addEventListener("resize", onResize, { passive: true });
    if (!isCoarsePointer && !reducedMotion) {
      window.addEventListener("pointermove", onPointerMove, { passive: true });
    }

    let resizeObserver: ResizeObserver | null = null;
    if (scrollTrackRef.current && "ResizeObserver" in window) {
      resizeObserver = new ResizeObserver(() => {
        updateTrackMetrics();
        latestScrollY = getScrollY();
        targetP = computeTargetP();
        currentP = targetP;
        render(currentP, latestScrollY, pointerX, pointerY, false);
      });
      resizeObserver.observe(scrollTrackRef.current);
    }

    latestScrollY = getScrollY();
    targetP = computeTargetP();
    currentP = targetP;
    render(currentP, latestScrollY, 0, 0, false);

    mountFooterWordmarkObserver();

    return () => {
      disposed = true;
      cancelJump();
      if (scrollIdleTimer !== null) clearTimeout(scrollIdleTimer);
      if (rafId !== null) cancelAnimationFrame(rafId);
      if (scrollRafId !== null) cancelAnimationFrame(scrollRafId);
      io?.disconnect();
      resizeObserver?.disconnect();
      reducedMotionMq.removeEventListener("change", onMotionPrefChange);
      mdMq.removeEventListener("change", onBreakpointChange);
      lgMq.removeEventListener("change", onBreakpointChange);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("scroll", onScroll);
      if (hasScrollEnd) {
        window.removeEventListener("scrollend", onScrollEnd);
      }
      window.removeEventListener("wheel", onUserScrollIntent);
      window.removeEventListener("touchstart", onUserScrollIntent);
      window.removeEventListener("keydown", onNavKeyDown);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointermove", onPointerMove);
      document.documentElement.classList.remove("has-motion");
      document.documentElement.style.scrollBehavior = prevScrollBehavior;
    };
  }, []);

  const ucSlideTarget = (i: number) =>
    UC_P0 + (i / (UC_SLIDE_COUNT - 1)) * (UC_P1 - UC_P0);

  const handleUcDot = (i: number) => {
    jumpToRef.current(ucSlideTarget(i));
  };

  const handleUcStep = (dir: 1 | -1) => {
    const local = clamp((latestPRef.current - UC_P0) / (UC_P1 - UC_P0), 0, 1);
    const cur = local * (UC_SLIDE_COUNT - 1);
    const next = clamp(Math.round(cur) + dir, 0, UC_SLIDE_COUNT - 1);
    jumpToRef.current(ucSlideTarget(next));
  };

  const scrollToTop = (ev: React.MouseEvent) => {
    ev.preventDefault();
    jumpToRef.current(0);
  };

  return (
    <div ref={rootRef} className="original-stage-root">
      <noscript>
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 95,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "var(--bg-light)",
            color: "var(--ink-dark)",
            fontFamily: "var(--font-body)",
            padding: "24px",
            textAlign: "center",
          }}
        >
          Brevox is a scroll-driven experience — please enable JavaScript to
          explore the site.
        </div>
      </noscript>

      {/* Adaptive Sticky Header (z-index: 40) */}
      <header id="corner-header" ref={headerRef} className="is-light-scene">
        <Link href="/" className="hdr-brand" onClick={scrollToTop}>
          <Image
            className="hdr-pill-badge-img"
            src="/images/brevox-icon.svg"
            alt=""
            width={22}
            height={22}
          />
          <span>BREVOX</span>
        </Link>
        <nav className="hdr-nav" aria-label="Primary">
          <Link className="hdr-link hdr-docs" href={LINKS.docs}>
            Docs
          </Link>
          <a
            className="hdr-link"
            href={LINKS.repo}
            target="_blank"
            rel="noopener noreferrer"
          >
            GitHub
          </a>
          <a
            href={target.downloadUrl}
            rel="noopener noreferrer"
            target={target.artifactFile ? undefined : "_blank"}
            className="hdr-cta"
            aria-label={`Download Brevox ${VERSION_LABEL} for ${target.shortLabel}`}
            title={target.shortLabel}
          >
            Download
          </a>
        </nav>
      </header>

      {/* Minimalist Scene Scrubber Rail (z-index: 45) */}
      <nav id="scene-rail" ref={railRef} className="is-light-scene" aria-label="Scenes">
        {[
          { p: 0, label: "01 Overview", aria: "Jump to Overview" },
          { p: 0.24, label: "02 Pipeline", aria: "Jump to Pipeline" },
          { p: UC_P0, label: "03 Use Cases", aria: "Jump to Use Cases" },
          { p: 0.72, label: "04 Privacy", aria: "Jump to Privacy" },
          { p: 0.94, label: "05 Download", aria: "Jump to Download" },
        ].map((item, idx) => (
          <button
            key={item.label}
            ref={(el) => {
              railBtnRefs.current[idx] = el;
            }}
            type="button"
            className={`rail-btn${idx === 0 ? " is-active" : ""}`}
            aria-label={item.aria}
            onClick={() => jumpToRef.current(item.p)}
          >
            <span className="rail-label">{item.label}</span>
            <span className="rail-dot" />
          </button>
        ))}
      </nav>

      {/* Fixed Architectural Stage (z-index: 10) */}
      <div id="stage">
        <div className="stage-canvas">
          {/* Scene 1: Light Studio */}
          <section
            className="scene is-active"
            id="scene-1"
            ref={(el) => {
              sceneRefs.current[0] = el;
            }}
          >
            <div className="layer z-scene s1-wall" ref={s1WallRef} aria-hidden="true">
              <div className="s1-beam" />
              <div className="s1-floor" />
            </div>

            <h1 id="cover-title" ref={s1TitleRef}>
              BREVOX
            </h1>

            <div className="layer z-mid" ref={s1MidRef}>
              <div className="s1-console-wrap">
                <p className="s1-tagline">
                  Voice-to-prompt dictation — speak once, get a perfect prompt.
                  RAM-only audio, your Gemini key, zero telemetry.
                </p>
                <div className="s1-desk-object">
                  <div ref={s1InteractiveRef} className="s1-interactive">
                    <div
                      className={`brevox-single-bar${copyState === "copied" ? " is-copied" : ""}`}
                      role="group"
                      aria-label="One-line install command"
                    >
                      <button
                        type="button"
                        className="s1-bar-copy-icon"
                        onClick={handleCopyCommand}
                        aria-label="Copy install command"
                        data-copied={copyState === "copied" ? "true" : undefined}
                        data-failed={copyState === "failed" ? "true" : undefined}
                      >
                        {copyState === "copied" ? (
                          <Check className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <Copy className="h-4 w-4" aria-hidden="true" />
                        )}
                      </button>
                      <span className="pill-wave" ref={pillWaveRef} aria-hidden="true">
                        <span />
                        <span />
                        <span />
                        <span />
                        <span />
                      </span>
                      <button
                        type="button"
                        className="s1-bar-cmd-btn"
                        onClick={handleCopyCommand}
                        aria-label={`Copy ${target.commandLabel} install command`}
                      >
                        <code className="s1-bar-cmd">
                          {copyState === "copied"
                            ? "Copied to clipboard!"
                            : copyState === "failed"
                              ? "Copy failed — select and copy manually"
                              : target.oneLineCommand}
                        </code>
                      </button>
                      <span className="sr-only" role="status" aria-live="polite">
                        {copyAnnouncement}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Scene 2: Dark Acoustic Pipeline Room */}
          <section
            className="scene"
            id="scene-2"
            aria-hidden="true"
            ref={(el) => {
              sceneRefs.current[1] = el;
            }}
          >
            <div className="scene-content" ref={s2ContentRef}>
              <div className="layer z-scene s2-room" ref={s2RoomRef}>
                <div className="s2-ring" />
              </div>
              <div className="edge-bar edge-bar-s2-l z-near" ref={s2EdgeLRef} />
              <div className="edge-bar edge-bar-s2-r z-near" ref={s2EdgeRRef} />
            </div>
          </section>

          {/* Scene 3: Light Prompt Modes Studio */}
          <section
            className="scene"
            id="scene-3"
            aria-hidden="true"
            ref={(el) => {
              sceneRefs.current[2] = el;
            }}
          >
            <div className="layer z-scene s3-wall" ref={s3WallRef}>
              <div className="s3-beam" />
            </div>
            <div className="edge-bar edge-bar-s3-r z-near" ref={s3EdgeRRef} />
          </section>

          {/* Scene 4: Dark Privacy & Keychain Vault */}
          <section
            className="scene"
            id="scene-4"
            aria-hidden="true"
            ref={(el) => {
              sceneRefs.current[3] = el;
            }}
          >
            <div className="scene-content" ref={s4ContentRef}>
              <div className="layer z-scene s4-room" ref={s4RoomRef}>
                <div className="s4-frame" />
              </div>
              <div className="edge-bar edge-bar-s4-l z-near" ref={s4EdgeLRef} />
            </div>
          </section>

          {/* Scene 5: Light Terrace Finale */}
          <section
            className="scene"
            id="scene-5"
            aria-hidden="true"
            ref={(el) => {
              sceneRefs.current[4] = el;
            }}
          >
            <div className="scene-content" ref={s5ContentRef}>
              <div className="layer z-scene s5-terrace" ref={s5TerraceRef}>
                <div className="s5-floor" />
                <div className="s5-ring" />
              </div>
              <div className="s5-plinth-bar z-mid" ref={s5PlinthRef} />
            </div>
          </section>

          {/* 4 Architectural Wipes (z-index: 12) */}
          <div className="z-wipe" id="wipe-1" ref={w1Ref} aria-hidden="true">
            <div className="wipe-pier" ref={w1PierRef} />
          </div>
          <div className="z-wipe" id="wipe-2" ref={w2Ref} aria-hidden="true">
            <div className="wipe-door wipe-door-left" ref={w2DoorLRef} />
            <div className="wipe-door wipe-door-right" ref={w2DoorRRef} />
          </div>
          <div className="z-wipe" id="wipe-3" ref={w3Ref} aria-hidden="true">
            <div className="wipe-slab" ref={w3SlabRef} />
          </div>
          <div className="z-wipe" id="wipe-4" ref={w4Ref} aria-hidden="true">
            <div className="wipe-mullion" ref={w4MullionRef} />
          </div>
        </div>
      </div>

      {/* Copy Beats Stage (z-index: 25) */}
      <main className="copy-stage" id="main-content" tabIndex={-1}>
        {/* Beat 2: Two-Stage Gemini Pipeline (Dark) — diagram only */}
        <article
          className="copy-beat copy-split beat-dark"
          id="copy-2"
          ref={(el) => {
            copyRefs.current[0] = el;
          }}
        >
          <PipelineDiagram
            svgRef={pipelineSvgRef}
            fdRef={fdRef}
            motionPaused={motionPaused}
            onToggleMotion={() => setMotionPaused((prev) => !prev)}
          />
        </article>

        {/* Beat 3: Real-time Use-Case Screenshot Carousel (Light) */}
        <article
          className="copy-beat beat-light"
          id="copy-3"
          ref={(el) => {
            copyRefs.current[1] = el;
          }}
        >
          <UseCaseCarousel
            rootRef={ucRootRef}
            viewportRef={ucViewportRef}
            trackRef={ucTrackRef}
            progressBarRef={ucProgressBarRef}
            controlsRef={ucControlsRef}
            statusRef={ucStatusRef}
            onDot={handleUcDot}
            onStep={handleUcStep}
          />
        </article>

        {/* Beat 4: Privacy & Keychain Boundary (Dark, Copy Right) */}
        <article
          className="copy-beat copy-split is-reversed beat-dark"
          id="copy-4"
          ref={(el) => {
            copyRefs.current[2] = el;
          }}
        >
          <div className="privacy-vault" aria-label="Brevox privacy guarantees">
            <div className="vault-row">
              <div>
                <div className="vault-key">RAM-Only Audio Buffer</div>
                <div className="vault-sub">
                  Audio is processed strictly in memory—never written to disk and never
                  logged.
                </div>
              </div>
              <span className="vault-tag">0 Disk Writes</span>
            </div>
            <div className="vault-row">
              <div>
                <div className="vault-key">OS Keychain Credentials</div>
                <div className="vault-sub">
                  Stored in GNOME Keyring, macOS Keychain, or Windows Credential Manager.
                </div>
              </div>
              <span className="vault-tag">BYOK</span>
            </div>
            <div className="vault-row">
              <div>
                <div className="vault-key">Secret Scrubbing</div>
                <div className="vault-sub">
                  Masks API keys, bearer tokens, and PEM blocks before Stage 2 or clipboard.
                </div>
              </div>
              <span className="vault-tag">Auto-Masked</span>
            </div>
            <div className="vault-row">
              <div>
                <div className="vault-key">Single Network Endpoint</div>
                <div className="vault-sub">
                  Talks exclusively to <code>generativelanguage.googleapis.com</code>. Zero
                  telemetry or analytics.
                </div>
              </div>
              <span className="vault-tag">Zero Telemetry</span>
            </div>
          </div>

          <div>
            <span className="beat-kicker">/ 04 · Privacy by Design</span>
            <h2>RAM-only audio. Zero telemetry. Your key.</h2>
            <p>
              No background update beacons, no crash reporters, and no plaintext config
              secrets. Run <code>brevox --diagnose</code> anytime to audit mic, paste tools,
              and Wayland portals locally.
            </p>
            <div className="btn-row">
              <Link
                className="btn-pill btn-ghost-dark"
                href={`${LINKS.about}#privacy`}
              >
                How your data is handled
              </Link>
            </div>
          </div>
        </article>

        {/* Beat 5: Finale (Light) */}
        <article
          className="copy-beat copy-center beat-light"
          id="copy-5"
          ref={(el) => {
            copyRefs.current[3] = el;
          }}
        >
          <span className="beat-kicker">Linux X11/Wayland · macOS 12+ · Windows 10+</span>
          <h2>One hotkey. Sixty seconds to first dictation.</h2>
          <p>
            Install the verified binary with SHA-256 checksum verification, finish the
            20-second guided wizard, or let your coding agent set it up via{" "}
            <code>npx skills add krishujeniya/brevox</code>.
          </p>
          <div className="btn-row">
            <a
              href={target.downloadUrl}
              rel="noopener noreferrer"
              target={target.artifactFile ? undefined : "_blank"}
              className="btn-pill btn-solid-dark"
              title={target.shortLabel}
            >
              Download Brevox {VERSION_LABEL}
            </a>
            <a
              className="btn-pill btn-ghost-light"
              href={LINKS.releases}
              target="_blank"
              rel="noopener noreferrer"
            >
              All Releases ↗
            </a>
          </div>
          <div className="finale-links">
            <Link href={LINKS.docs}>Docs</Link>
            <Link href={LINKS.gettingStarted}>Getting Started</Link>
            <Link href={LINKS.usage}>Usage</Link>
            <Link href={LINKS.troubleshooting}>Troubleshooting</Link>
            <Link href={LINKS.about}>About</Link>
            <Link href={LINKS.faq}>FAQ</Link>
            <Link href={LINKS.terms}>Terms</Link>
            <Link href={LINKS.changelog}>Changelog</Link>
            <a href={LINKS.llms}>llms.txt</a>
          </div>
          <div className="beat-metrics finale-proof" aria-label="Brevox facts">
            <span className="metric-pill">MIT License</span>
            <span className="metric-pill">{VERSION_LABEL}</span>
            <span className="metric-pill">Linux · macOS · Windows</span>
            <span className="metric-pill">SHA-256 Verified</span>
            <span className="metric-pill">Zero Telemetry</span>
          </div>
        </article>
      </main>

      {/* Virtual Scroll Spacer (720svh) */}
      <div id="scroll-track" ref={scrollTrackRef} aria-hidden="true" />

      {/* AGYOS Signature Footer */}
      <footer className="site-footer" id="site-footer" ref={footerRef}>
        <div className="footer-shell">
          <div className="footer-top">
            <div className="footer-tagline">
              © 2026 Brevox — Speak once. Get a perfect prompt.
            </div>
            <nav className="footer-links" aria-label="Footer">
              <Link href={LINKS.docs}>Docs</Link>
              <Link href={LINKS.gettingStarted}>Getting Started</Link>
              <Link href={LINKS.usage}>Usage</Link>
              <Link href={LINKS.changelog}>Changelog</Link>
              <Link href={LINKS.about}>About</Link>
              <Link href={LINKS.faq}>FAQ</Link>
              <Link href={LINKS.terms}>Terms</Link>
              <Link href={LINKS.troubleshooting}>Troubleshooting</Link>
              <a href={LINKS.agyos} target="_blank" rel="noopener noreferrer">
                AGYOS
              </a>
              <a href={LINKS.sponsor} target="_blank" rel="noopener noreferrer">
                Sponsor
              </a>
              <a href={LINKS.repo} target="_blank" rel="noopener noreferrer">
                GitHub
              </a>
            </nav>
          </div>

          <div className="footer-banner" aria-hidden="true">
            <div className="footer-wordmark" id="footer-wordmark" ref={footerWordmarkRef}>
              <span className="footer-part footer-left">
                <span className="footer-letter">B</span>
                <span className="footer-letter">R</span>
                <span className="footer-letter">E</span>
              </span>
              <span className="footer-part footer-right">
                <span className="footer-letter footer-float-1">V</span>
                <span className="footer-letter footer-float-2">O</span>
                <span className="footer-letter footer-float-3">X</span>
              </span>
            </div>
          </div>

          <div className="footer-bottom">
            <div className="footer-meta">
              <span>Brevox</span>
              <span className="footer-sep">/</span>
              <a href={LINKS.author} target="_blank" rel="author noopener noreferrer">
                Built by Krish Ujeniya
              </a>
            </div>
            <button type="button" className="back-top" onClick={scrollToTop}>
              <span>Back to top</span>
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M12 19V5" />
                <path d="M5 12l7-7 7 7" />
              </svg>
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
