"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";
import "@/app/original-stage.css";
import { copyTextToClipboard } from "@/lib/clipboard";
import { usePlatformTarget } from "@/lib/platform-download";
import {
  LINKS,
  PIPELINE_STAGES,
  PROMPT_MODES,
  VERSION_LABEL,
} from "@/lib/site-data";
import { useInstallDialog } from "@/features/install/InstallProvider";

const clamp = (v: number, lo: number, hi: number) =>
  v < lo ? lo : v > hi ? hi : v;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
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
  const { openInstall } = useInstallDialog();
  const target = usePlatformTarget();

  const rootRef = useRef<HTMLDivElement | null>(null);
  const loaderRef = useRef<HTMLDivElement | null>(null);
  const headerRef = useRef<HTMLElement | null>(null);
  const railRef = useRef<HTMLElement | null>(null);
  const scrollTrackRef = useRef<HTMLDivElement | null>(null);
  const footerRef = useRef<HTMLElement | null>(null);
  const footerWordmarkRef = useRef<HTMLDivElement | null>(null);
  const coverTitleRef = useRef<HTMLHeadingElement | null>(null);
  const s1InteractiveRef = useRef<HTMLDivElement | null>(null);

  const sceneRefs = useRef<Array<HTMLElement | null>>([null, null, null, null, null]);
  const copyRefs = useRef<Array<HTMLElement | null>>([null, null, null, null]);
  const railBtnRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const s1BgRef = useRef<HTMLDivElement | null>(null);
  const s1MidRef = useRef<HTMLDivElement | null>(null);
  const s1NearRef = useRef<HTMLDivElement | null>(null);
  const s2BgRef = useRef<HTMLDivElement | null>(null);
  const s2NearLRef = useRef<HTMLDivElement | null>(null);
  const s2NearRRef = useRef<HTMLDivElement | null>(null);
  const s3BgRef = useRef<HTMLDivElement | null>(null);
  const s3NearRef = useRef<HTMLDivElement | null>(null);
  const s4BgRef = useRef<HTMLDivElement | null>(null);
  const s4NearRef = useRef<HTMLDivElement | null>(null);
  const s5BgRef = useRef<HTMLDivElement | null>(null);
  const s5MidRef = useRef<HTMLDivElement | null>(null);

  const w1Ref = useRef<HTMLDivElement | null>(null);
  const w1ElRef = useRef<HTMLDivElement | null>(null);
  const w2Ref = useRef<HTMLDivElement | null>(null);
  const w2LRef = useRef<HTMLDivElement | null>(null);
  const w2RRef = useRef<HTMLDivElement | null>(null);
  const w3Ref = useRef<HTMLDivElement | null>(null);
  const w3ElRef = useRef<HTMLDivElement | null>(null);
  const w4Ref = useRef<HTMLDivElement | null>(null);
  const w4ElRef = useRef<HTMLDivElement | null>(null);

  const jumpToRef = useRef<(pVal: number) => void>(() => {});

  const [pipeStep, setPipeStep] = useState(PIPELINE_STAGES.length - 1);
  const pipeTimersRef = useRef<Array<ReturnType<typeof setTimeout>>>([]);
  const [selectedMode, setSelectedMode] = useState<string>(PROMPT_MODES[0].id);
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const commandRef = useRef<string>(target.oneLineCommand);

  useEffect(() => {
    commandRef.current = target.oneLineCommand;
  }, [target.oneLineCommand]);

  useEffect(() => {
    const triggerCopy = async () => {
      await copyTextToClipboard(commandRef.current);
      setCopied(true);
      if (copyTimerRef.current !== null) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 1800);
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
      for (const id of pipeTimersRef.current) clearTimeout(id);
      if (copyTimerRef.current !== null) clearTimeout(copyTimerRef.current);
    };
  }, []);

  async function handleCopyCommand() {
    await copyTextToClipboard(commandRef.current);
    setCopied(true);
    if (copyTimerRef.current !== null) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => setCopied(false), 1800);
  }

  function runPipelineDemo() {
    for (const id of pipeTimersRef.current) clearTimeout(id);
    pipeTimersRef.current = [];
    PIPELINE_STAGES.forEach((_, idx) => {
      const tid = setTimeout(() => setPipeStep(idx), idx * 850);
      pipeTimersRef.current.push(tid);
    });
  }

  useEffect(() => {
    const prevScrollBehavior = document.documentElement.style.scrollBehavior;
    document.documentElement.style.scrollBehavior = "auto";

    const reducedMotionMq = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reducedMotion = reducedMotionMq.matches;
    const isCoarsePointer = window.matchMedia("(pointer: coarse)").matches;

    let targetP = 0;
    let currentP = 0;
    let pointerTargetX = 0;
    let pointerTargetY = 0;
    let pointerX = 0;
    let pointerY = 0;
    let rafId: number | null = null;
    let lastTickMs = 0;
    let disposed = false;

    // Cache track max scroll to avoid offsetHeight reads on every scroll/frame.
    let trackMaxScroll = Math.max(1, window.innerHeight * 4.4);
    const updateTrackMetrics = () => {
      const trackH = scrollTrackRef.current?.offsetHeight || window.innerHeight * 5.4;
      trackMaxScroll = Math.max(1, trackH - window.innerHeight);
    };
    updateTrackMetrics();

    const getScrollY = () =>
      window.scrollY || document.documentElement.scrollTop || document.body.scrollTop || 0;

    const computeTargetP = () => clamp(getScrollY() / trackMaxScroll, 0, 1);

    // Cached DOM state so unchanged properties/classes are never rewritten mid-frame.
    const prevSceneActive = [true, false, false, false, false];
    const prevSceneClip = ["none", "none", "none", "none", "none"];
    const prevWipeActive = [false, false, false, false];
    const prevCopyOpacity = [-1, -1, -1, -1];
    const prevCopyInteractive: Array<boolean | null> = [null, null, null, null];
    let prevHdrAlpha = -1;
    let prevHdrVisible = false;
    let prevInDarkScene: boolean | null = null;
    let prevActiveIdx = -1;
    let prevS1Inert: boolean | null = null;

    const setSceneState = (
      index: number,
      active: boolean,
      clipPath: string | null,
    ) => {
      const sceneEl = sceneRefs.current[index];
      if (!sceneEl) return;
      if (prevSceneActive[index] !== active) {
        prevSceneActive[index] = active;
        sceneEl.classList.toggle("is-active", active);
      }
      const nextClip = active && clipPath ? clipPath : "none";
      if (prevSceneClip[index] !== nextClip) {
        prevSceneClip[index] = nextClip;
        sceneEl.style.clipPath = nextClip;
      }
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

    const applyCopyBeat = (index: number, opacity: number) => {
      const el = copyRefs.current[index];
      if (!el) return;
      const quantized = opacity <= 0.004 ? 0 : opacity >= 0.996 ? 1 : opacity;
      if (Math.abs(prevCopyOpacity[index] - quantized) < 0.001) return;
      prevCopyOpacity[index] = quantized;

      const isVisible = quantized > 0;
      const isAnimating = quantized > 0 && quantized < 1;
      el.style.visibility = isVisible ? "visible" : "hidden";
      el.classList.toggle("is-animating", isAnimating);
      el.style.opacity = quantized.toFixed(3);
      if (isVisible) {
        const yOffset = (1 - quantized) * 18;
        if (el.classList.contains("copy-center")) {
          el.style.transform = `translate3d(-50%, calc(-50% + ${yOffset.toFixed(2)}px), 0)`;
        } else {
          el.style.transform = `translate3d(0, calc(-50% + ${yOffset.toFixed(2)}px), 0)`;
        }
      }

      const interactive = quantized > 0.45;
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

    // Time/space: O(1) math and O(1) cached DOM writes per rAF tick (zero reflows).
    const render = (p: number, px: number, py: number) => {
      const pScale = reducedMotion || isCoarsePointer ? 0 : 1;
      const dx = px * 26 * pScale;
      const dy = py * 18 * pScale;

      const hdrAlpha = smoothstep(0.04, 0.085, p);
      if (headerRef.current && Math.abs(prevHdrAlpha - hdrAlpha) >= 0.002) {
        prevHdrAlpha = hdrAlpha;
        headerRef.current.style.opacity = hdrAlpha.toFixed(3);
      }
      const hdrVisible = hdrAlpha > 0.05;
      if (headerRef.current && prevHdrVisible !== hdrVisible) {
        prevHdrVisible = hdrVisible;
        headerRef.current.classList.toggle("is-visible", hdrVisible);
      }

      const inDarkScene = (p >= 0.145 && p < 0.39) || (p >= 0.635 && p < 0.855);
      if (prevInDarkScene !== inDarkScene) {
        prevInDarkScene = inDarkScene;
        if (headerRef.current) {
          headerRef.current.classList.toggle("is-dark-scene", inDarkScene);
          headerRef.current.classList.toggle("is-light-scene", !inDarkScene);
        }
        if (railRef.current) {
          railRef.current.classList.toggle("is-dark-scene", inDarkScene);
          railRef.current.classList.toggle("is-light-scene", !inDarkScene);
        }
      }

      let activeIdx = 0;
      if (p >= 0.83) activeIdx = 4;
      else if (p >= 0.62) activeIdx = 3;
      else if (p >= 0.39) activeIdx = 2;
      else if (p >= 0.145) activeIdx = 1;
      if (prevActiveIdx !== activeIdx) {
        railBtnRefs.current.forEach((btn, idx) => {
          btn?.classList.toggle("is-active", idx === activeIdx);
        });
        prevActiveIdx = activeIdx;
      }

      /* Scene 1: Hero wordmark + single command bar (0.00 - 0.165) */
      const s1Active = p < 0.165;
      setSceneState(0, s1Active, null);
      const s1Inert = p >= 0.085;
      if (s1InteractiveRef.current && prevS1Inert !== s1Inert) {
        prevS1Inert = s1Inert;
        s1InteractiveRef.current.classList.toggle("is-inert", s1Inert);
      }
      if (s1Active) {
        const t1 = clamp(p / 0.16, 0, 1);
        const titleFade = 1 - smoothstep(0.035, 0.095, p);
        const titleDrift = reducedMotion ? 0 : mix(0, -12, smoothstep(0.0, 0.095, p));
        if (coverTitleRef.current) {
          coverTitleRef.current.style.opacity = titleFade.toFixed(3);
          coverTitleRef.current.style.transform = `translate3d(calc(-50% + ${(dx * 0.5).toFixed(2)}px), calc(-50% + ${titleDrift.toFixed(2)}% + ${(dy * 0.32).toFixed(2)}px), 0)`;
        }
        if (s1BgRef.current) {
          s1BgRef.current.style.transform = `translate3d(${(dx * 0.3).toFixed(2)}px, ${(dy * 0.2).toFixed(2)}px, 0)`;
        }
        if (s1MidRef.current) {
          s1MidRef.current.style.opacity = titleFade.toFixed(3);
          s1MidRef.current.style.transform = `translate3d(${(dx * 0.78).toFixed(2)}px, ${(dy * 0.38 - t1 * 16).toFixed(2)}px, 0)`;
        }
        const nearX = reducedMotion ? 0 : mix(0, -9.5, t1);
        if (s1NearRef.current) {
          s1NearRef.current.style.transform = `translate3d(calc(${nearX.toFixed(2)}% + ${(dx * -1.35).toFixed(2)}px), ${(dy * -0.6).toFixed(2)}px, 0)`;
        }
      }

      /* Wipe 1 (0.09 - 0.16) */
      const w1Active = p >= 0.09 && p <= 0.165;
      setWipeActive(0, w1Ref.current, w1Active);
      let seamLeft = 100;
      if (p > 0.16) seamLeft = 0;
      else if (w1Active) {
        const wt1 = smoothstep(0.09, 0.16, p);
        const pierX = mix(68, -68, wt1);
        if (w1ElRef.current) {
          w1ElRef.current.style.transform = `translate3d(${pierX.toFixed(2)}vw, 0, 0)`;
        }
        seamLeft = clamp(mix(100, 0, wt1), 0, 100);
      }

      /* Scene 2: Pipeline (0.09 - 0.39) */
      const s2Active = p >= 0.09 && p < 0.39;
      setSceneState(
        1,
        s2Active,
        p < 0.16 ? `inset(0 0 0 ${seamLeft.toFixed(2)}%)` : null,
      );
      if (s2Active) {
        const t2 = clamp((p - 0.09) / 0.3, 0, 1);
        const partX = reducedMotion ? 0 : mix(0, 10.5, t2);
        if (s2BgRef.current) {
          s2BgRef.current.style.transform = `translate3d(${(dx * 0.3).toFixed(2)}px, ${(dy * 0.2).toFixed(2)}px, 0)`;
        }
        if (s2NearLRef.current) {
          s2NearLRef.current.style.transform = `translate3d(calc(${(-partX).toFixed(2)}% + ${(dx * -1.25).toFixed(2)}px), ${(dy * -0.55).toFixed(2)}px, 0)`;
        }
        if (s2NearRRef.current) {
          s2NearRRef.current.style.transform = `translate3d(calc(${partX.toFixed(2)}% + ${(dx * 1.25).toFixed(2)}px), ${(dy * -0.55).toFixed(2)}px, 0)`;
        }
      }

      /* Wipe 2 (0.34 - 0.41) */
      const w2Active = p >= 0.34 && p <= 0.415;
      setWipeActive(1, w2Ref.current, w2Active);
      if (w2Active) {
        const wt2 = clamp((p - 0.34) / 0.07, 0, 1);
        let doorOffset = 0;
        if (wt2 < 0.42) {
          doorOffset = mix(102, 0, smoothstep(0, 0.42, wt2));
        } else if (wt2 > 0.58) {
          doorOffset = mix(0, 102, smoothstep(0.58, 1, wt2));
        }
        if (w2LRef.current) {
          w2LRef.current.style.transform = `translate3d(${(-doorOffset).toFixed(2)}%, 0, 0)`;
        }
        if (w2RRef.current) {
          w2RRef.current.style.transform = `translate3d(${doorOffset.toFixed(2)}%, 0, 0)`;
        }
      }

      /* Scene 3: Prompt Modes (0.37 - 0.645) */
      const s3Active = p >= 0.37 && p <= 0.645;
      setSceneState(2, s3Active, null);
      if (s3Active) {
        if (s3BgRef.current) {
          s3BgRef.current.style.transform = `translate3d(${(dx * 0.28).toFixed(2)}px, ${(dy * 0.18).toFixed(2)}px, 0)`;
        }
        if (s3NearRef.current) {
          s3NearRef.current.style.transform = `translate3d(${(dx * -1.25).toFixed(2)}px, ${(dy * -0.55).toFixed(2)}px, 0)`;
        }
      }

      /* Wipe 3 (0.58 - 0.65) */
      const w3Active = p >= 0.58 && p <= 0.655;
      setWipeActive(2, w3Ref.current, w3Active);
      let seamTop = 100;
      if (p > 0.65) seamTop = 0;
      else if (w3Active) {
        const wt3 = smoothstep(0.58, 0.65, p);
        const slabY = mix(62, -71, wt3);
        if (w3ElRef.current) {
          w3ElRef.current.style.transform = `translate3d(0, ${slabY.toFixed(2)}vh, 0)`;
        }
        seamTop = clamp(mix(100, 0, wt3), 0, 100);
      }

      /* Scene 4: Privacy Vault (0.58 - 0.865) */
      const s4Active = p >= 0.58 && p <= 0.865;
      setSceneState(
        3,
        s4Active,
        p < 0.65 ? `inset(${seamTop.toFixed(2)}% 0 0 0)` : null,
      );
      if (s4Active) {
        if (s4BgRef.current) {
          s4BgRef.current.style.transform = `translate3d(${(dx * 0.3).toFixed(2)}px, ${(dy * 0.2).toFixed(2)}px, 0)`;
        }
        if (s4NearRef.current) {
          s4NearRef.current.style.transform = `translate3d(${(dx * -1.35).toFixed(2)}px, ${(dy * -0.6).toFixed(2)}px, 0)`;
        }
      }

      /* Wipe 4 (0.80 - 0.87) */
      const w4Active = p >= 0.8 && p <= 0.875;
      setWipeActive(3, w4Ref.current, w4Active);
      let seamRight = 100;
      if (p > 0.87) seamRight = 0;
      else if (w4Active) {
        const wt4 = smoothstep(0.8, 0.87, p);
        const mullionX = mix(-68, 68, wt4);
        if (w4ElRef.current) {
          w4ElRef.current.style.transform = `translate3d(${mullionX.toFixed(2)}vw, 0, 0)`;
        }
        seamRight = clamp(mix(100, 0, wt4), 0, 100);
      }

      /* Scene 5: Terrace Finale (0.80 - 1.00) */
      const s5Active = p >= 0.8;
      setSceneState(
        4,
        s5Active,
        p < 0.87 ? `inset(0 ${seamRight.toFixed(2)}% 0 0)` : null,
      );
      if (s5Active) {
        if (s5BgRef.current) {
          s5BgRef.current.style.transform = `translate3d(${(dx * 0.28).toFixed(2)}px, ${(dy * 0.18).toFixed(2)}px, 0)`;
        }
        if (s5MidRef.current) {
          s5MidRef.current.style.transform = `translate3d(${(dx * 0.78).toFixed(2)}px, ${(dy * 0.36).toFixed(2)}px, 0)`;
        }
      }

      applyCopyBeat(0, bandFade(p, 0.155, 0.185, 0.31, 0.34));
      applyCopyBeat(1, bandFade(p, 0.405, 0.435, 0.56, 0.585));
      applyCopyBeat(2, bandFade(p, 0.645, 0.675, 0.78, 0.805));
      applyCopyBeat(3, bandFade(p, 0.865, 0.895, null, null));
    };

    // Delta-time exponential damping keeps motion identical across 60Hz/120Hz/144Hz.
    const tick = (now: number) => {
      rafId = null;
      if (disposed) return;

      const dt = lastTickMs === 0 ? 1 / 60 : Math.min(0.05, Math.max(0.001, (now - lastTickMs) / 1000));
      lastTickMs = now;

      const dp = targetP - currentP;
      const dpx = pointerTargetX - pointerX;
      const dpy = pointerTargetY - pointerY;

      if (reducedMotion) {
        currentP = targetP;
        pointerX = pointerTargetX;
        pointerY = pointerTargetY;
      } else {
        const scrollAlpha = 1 - Math.exp(-12 * dt);
        const ptrAlpha = 1 - Math.exp(-8.5 * dt);
        currentP += dp * scrollAlpha;
        pointerX += dpx * ptrAlpha;
        pointerY += dpy * ptrAlpha;
      }

      const settled =
        Math.abs(targetP - currentP) <= 0.00018 &&
        Math.abs(pointerTargetX - pointerX) <= 0.001 &&
        Math.abs(pointerTargetY - pointerY) <= 0.001;

      if (settled) {
        currentP = targetP;
        pointerX = pointerTargetX;
        pointerY = pointerTargetY;
        lastTickMs = 0;
      }

      render(currentP, pointerX, pointerY);

      if (!disposed && !settled) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const schedule = () => {
      if (rafId === null && !disposed) {
        rafId = requestAnimationFrame(tick);
      }
    };

    // Single-stage easing: jump scroll position directly and let exponential damping animate.
    jumpToRef.current = (pVal: number) => {
      const clamped = clamp(pVal, 0, 1);
      const y = Math.round(clamped * trackMaxScroll);
      targetP = clamped;
      window.scrollTo({ top: y, behavior: "auto" });
      if (reducedMotion) {
        currentP = clamped;
        render(currentP, 0, 0);
      } else {
        schedule();
      }
    };

    const onScroll = () => {
      targetP = computeTargetP();
      schedule();
    };

    const onResize = () => {
      updateTrackMetrics();
      targetP = computeTargetP();
      schedule();
    };

    const onPointerMove = (ev: PointerEvent) => {
      pointerTargetX = (ev.clientX / window.innerWidth) * 2 - 1;
      pointerTargetY = (ev.clientY / window.innerHeight) * 2 - 1;
      schedule();
    };

    const onMotionPrefChange = (ev: MediaQueryListEvent) => {
      reducedMotion = ev.matches;
      if (reducedMotion) {
        pointerTargetX = 0;
        pointerTargetY = 0;
        pointerX = 0;
        pointerY = 0;
        window.removeEventListener("pointermove", onPointerMove);
        document.documentElement.classList.remove("has-motion");
        footerWordmarkRef.current?.classList.add("in-view");
      } else {
        document.documentElement.classList.add("has-motion");
        if (!isCoarsePointer) {
          window.addEventListener("pointermove", onPointerMove, { passive: true });
        }
      }
      render(targetP, pointerX, pointerY);
    };

    reducedMotionMq.addEventListener("change", onMotionPrefChange);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });
    if (!isCoarsePointer && !reducedMotion) {
      window.addEventListener("pointermove", onPointerMove, { passive: true });
    }

    let resizeObserver: ResizeObserver | null = null;
    if (scrollTrackRef.current && "ResizeObserver" in window) {
      resizeObserver = new ResizeObserver(() => {
        updateTrackMetrics();
        targetP = computeTargetP();
        schedule();
      });
      resizeObserver.observe(scrollTrackRef.current);
    }

    targetP = computeTargetP();
    currentP = targetP;
    render(currentP, 0, 0);

    const releaseLoader = () => {
      loaderRef.current?.classList.add("is-ready");
    };

    const loaderTimer = setTimeout(releaseLoader, 700);
    if (document.fonts && document.fonts.ready) {
      Promise.race([
        document.fonts.ready,
        new Promise<void>((r) => setTimeout(r, 700)),
      ]).then(releaseLoader);
    }

    // Observe footer intersection to hide rail without per-frame getBoundingClientRect().
    let footerRailObserver: IntersectionObserver | null = null;
    if (footerRef.current && railRef.current && "IntersectionObserver" in window) {
      footerRailObserver = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            railRef.current?.classList.toggle("is-footer-covered", entry.isIntersecting);
          }
        },
        { rootMargin: "0px 0px -35% 0px", threshold: 0 },
      );
      footerRailObserver.observe(footerRef.current);
    }

    // Continuous midpoint toggle matching AGYOS footer split-converge animation.
    let io: IntersectionObserver | null = null;
    if (footerWordmarkRef.current && "IntersectionObserver" in window && !reducedMotion) {
      document.documentElement.classList.add("has-motion");
      io = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            footerWordmarkRef.current?.classList.toggle("in-view", entry.isIntersecting);
          }
        },
        { threshold: 0.45 },
      );
      io.observe(footerWordmarkRef.current);
    } else {
      footerWordmarkRef.current?.classList.add("in-view");
    }

    return () => {
      disposed = true;
      clearTimeout(loaderTimer);
      if (rafId !== null) cancelAnimationFrame(rafId);
      io?.disconnect();
      footerRailObserver?.disconnect();
      resizeObserver?.disconnect();
      reducedMotionMq.removeEventListener("change", onMotionPrefChange);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointermove", onPointerMove);
      document.documentElement.classList.remove("has-motion");
      document.documentElement.style.scrollBehavior = prevScrollBehavior;
    };
  }, []);

  const currentPipeStage = PIPELINE_STAGES[pipeStep] ?? PIPELINE_STAGES[3];
  const currentMode =
    PROMPT_MODES.find((m) => m.id === selectedMode) ?? PROMPT_MODES[0];

  const scrollToTop = (ev: React.MouseEvent) => {
    ev.preventDefault();
    jumpToRef.current(0);
  };

  return (
    <div ref={rootRef} className="original-stage-root">
      {/* Preload Curtain (z-index: 90) */}
      <div id="stage-loader" ref={loaderRef} aria-hidden="true">
        <span className="loader-mark">
          <span className="loader-dot" />
          BREVOX
        </span>
      </div>

      {/* Adaptive Sticky Header (z-index: 40) */}
      <header id="corner-header" ref={headerRef} className="is-light-scene">
        <Link href="/" className="hdr-brand" onClick={scrollToTop}>
          <span className="hdr-pill-badge">B</span>
          <span>BREVOX</span>
        </Link>
        <nav className="hdr-nav" aria-label="Primary navigation">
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
      <nav id="scene-rail" ref={railRef} className="is-light-scene" aria-label="Scene navigation">
        {[
          { p: 0, label: "01 Overview", aria: "Jump to Overview" },
          { p: 0.24, label: "02 Pipeline", aria: "Jump to Pipeline" },
          { p: 0.49, label: "03 Modes", aria: "Jump to Prompt Modes" },
          { p: 0.72, label: "04 Privacy", aria: "Jump to Privacy" },
          { p: 0.94, label: "05 Install", aria: "Jump to Download" },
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
            <div className="layer z-scene s1-wall" ref={s1BgRef} aria-hidden="true">
              <svg viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice">
                <defs>
                  <linearGradient id="s1Light" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#ffffff" />
                    <stop offset="58%" stopColor="#f7f7f7" />
                    <stop offset="100%" stopColor="#e9e9e9" />
                  </linearGradient>
                  <linearGradient id="s1Shadow" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#050505" stopOpacity="0.045" />
                    <stop offset="100%" stopColor="#050505" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <rect width="1920" height="1080" fill="url(#s1Light)" />
                <line x1="480" y1="0" x2="480" y2="1080" stroke="#dcdcdc" strokeWidth="1" />
                <line x1="1440" y1="0" x2="1440" y2="1080" stroke="#dcdcdc" strokeWidth="1" />
                <line x1="0" y1="760" x2="1920" y2="760" stroke="#dcdcdc" strokeWidth="1" />
                <polygon points="1080,0 1640,0 1320,1080 760,1080" fill="url(#s1Shadow)" />
                <rect x="0" y="760" width="1920" height="320" fill="#efefef" />
              </svg>
            </div>

            <h1 id="cover-title" ref={coverTitleRef}>
              BREVOX
            </h1>

            <div className="layer z-mid" ref={s1MidRef}>
              <div className="s1-console-wrap">
                <div className="s1-desk-object">
                  <div ref={s1InteractiveRef} className="s1-interactive">
                    <div
                      className={`brevox-single-bar${copied ? " is-copied" : ""}`}
                      role="group"
                      aria-label="One-line install command"
                      title={`Click or press Ctrl+Shift+Space to copy (${target.commandLabel})`}
                    >
                      <button
                        type="button"
                        className="s1-bar-copy-icon"
                        onClick={handleCopyCommand}
                        aria-label={copied ? "Copied install command" : "Copy install command"}
                        aria-live="polite"
                        data-copied={copied ? "true" : undefined}
                      >
                        {copied ? (
                          <Check className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <Copy className="h-4 w-4" aria-hidden="true" />
                        )}
                      </button>
                      <span className="pill-wave" aria-hidden="true">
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
                          {copied ? "Copied to clipboard!" : target.oneLineCommand}
                        </code>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="layer z-near" ref={s1NearRef} aria-hidden="true">
              <svg viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice">
                <g fill="#050505">
                  <polygon points="0,0 148,0 246,356 198,376 62,140 0,140" opacity="0.92" />
                  <circle cx="222" cy="366" r="34" fill="#141414" stroke="#2e2e2e" strokeWidth="3" />
                  <rect x="208" y="392" width="28" height="96" rx="14" fill="#050505" />
                </g>
              </svg>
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
            <div className="layer z-scene s2-room" ref={s2BgRef}>
              <svg viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice">
                <rect width="1920" height="1080" fill="#050505" />
                <g stroke="#1a1a1a" strokeWidth="1">
                  <line x1="240" y1="0" x2="240" y2="1080" />
                  <line x1="480" y1="0" x2="480" y2="1080" />
                  <line x1="960" y1="0" x2="960" y2="1080" />
                  <line x1="1440" y1="0" x2="1440" y2="1080" />
                  <line x1="1680" y1="0" x2="1680" y2="1080" />
                  <line x1="0" y1="220" x2="1920" y2="220" />
                  <line x1="0" y1="860" x2="1920" y2="860" />
                </g>
                <circle cx="960" cy="540" r="420" fill="none" stroke="#181818" strokeWidth="1" />
              </svg>
            </div>
            <div className="layer z-near" ref={s2NearLRef}>
              <svg viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice">
                <rect x="0" y="0" width="96" height="1080" fill="#0b0b0b" />
                <line x1="96" y1="0" x2="96" y2="1080" stroke="#262626" strokeWidth="1.5" />
              </svg>
            </div>
            <div className="layer z-near" ref={s2NearRRef}>
              <svg viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice">
                <rect x="1824" y="0" width="96" height="1080" fill="#0b0b0b" />
                <line x1="1824" y1="0" x2="1824" y2="1080" stroke="#262626" strokeWidth="1.5" />
              </svg>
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
            <div className="layer z-scene s3-wall" ref={s3BgRef}>
              <svg viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice">
                <rect width="1920" height="1080" fill="#f7f7f7" />
                <g stroke="#dcdcdc" strokeWidth="1">
                  <line x1="0" y1="180" x2="1920" y2="180" />
                  <line x1="0" y1="900" x2="1920" y2="900" />
                  <line x1="640" y1="0" x2="640" y2="1080" />
                  <line x1="1280" y1="0" x2="1280" y2="1080" />
                </g>
                <polygon points="0,0 560,0 320,1080 0,1080" fill="#ffffff" opacity="0.55" />
              </svg>
            </div>
            <div className="layer z-near" ref={s3NearRef}>
              <svg viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice">
                <rect x="1836" y="0" width="84" height="1080" fill="#eaeaea" />
                <line x1="1836" y1="0" x2="1836" y2="1080" stroke="#dcdcdc" strokeWidth="2" />
              </svg>
            </div>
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
            <div className="layer z-scene s4-room" ref={s4BgRef}>
              <svg viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice">
                <rect width="1920" height="1080" fill="#050505" />
                <g stroke="#191919" strokeWidth="1">
                  <line x1="320" y1="0" x2="320" y2="1080" />
                  <line x1="960" y1="0" x2="960" y2="1080" />
                  <line x1="1600" y1="0" x2="1600" y2="1080" />
                  <line x1="0" y1="540" x2="1920" y2="540" />
                </g>
                <rect
                  x="180"
                  y="180"
                  width="560"
                  height="720"
                  rx="24"
                  fill="none"
                  stroke="#1f1f1f"
                  strokeWidth="1"
                />
              </svg>
            </div>
            <div className="layer z-near" ref={s4NearRef}>
              <svg viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice">
                <rect x="0" y="0" width="76" height="1080" fill="#0d0d0d" />
                <line x1="76" y1="0" x2="76" y2="1080" stroke="#262626" strokeWidth="1.5" />
              </svg>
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
            <div className="layer z-scene s5-terrace" ref={s5BgRef}>
              <svg viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice">
                <rect width="1920" height="1080" fill="#f7f7f7" />
                <line x1="0" y1="740" x2="1920" y2="740" stroke="#dcdcdc" strokeWidth="1" />
                <rect x="0" y="740" width="1920" height="340" fill="#efefef" />
                <circle cx="960" cy="480" r="360" fill="none" stroke="#e4e4e4" strokeWidth="1" />
              </svg>
            </div>
            <div className="layer z-mid" ref={s5MidRef}>
              <svg viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice">
                <rect x="360" y="820" width="1200" height="18" rx="9" fill="#dcdcdc" />
              </svg>
            </div>
          </section>

          {/* 4 Architectural Wipes (z-index: 12) */}
          <div className="z-wipe" ref={w1Ref} aria-hidden="true">
            <div className="wipe-pier" ref={w1ElRef} />
          </div>
          <div className="z-wipe" ref={w2Ref} aria-hidden="true">
            <div className="wipe-door wipe-door-left" ref={w2LRef} />
            <div className="wipe-door wipe-door-right" ref={w2RRef} />
          </div>
          <div className="z-wipe" ref={w3Ref} aria-hidden="true">
            <div className="wipe-slab" ref={w3ElRef} />
          </div>
          <div className="z-wipe" ref={w4Ref} aria-hidden="true">
            <div className="wipe-mullion" ref={w4ElRef} />
          </div>
        </div>
      </div>

      {/* Copy Beats Stage (z-index: 25) */}
      <main className="copy-stage" id="top">
        {/* Beat 2: Two-Stage Gemini Pipeline (Dark) */}
        <article
          className="copy-beat copy-split beat-dark"
          id="copy-2"
          ref={(el) => {
            copyRefs.current[0] = el;
          }}
        >
          <div>
            <span className="beat-kicker">/ 02 · Two-Stage Pipeline</span>
            <h2>Real-time speech to structured Markdown.</h2>
            <p>
              Stage 1 streams audio over <strong>Gemini Live WS</strong> with automatic
              batch fallback. Stage 2 restructures raw speech through{" "}
              <strong>Gemini Flash Lite</strong> and hands the result straight to the
              native paste engine.
            </p>
            <div className="btn-row">
              <a
                href={target.downloadUrl}
                rel="noopener noreferrer"
                target={target.artifactFile ? undefined : "_blank"}
                className="btn-pill btn-solid-light"
                title={target.shortLabel}
              >
                Download {VERSION_LABEL}
              </a>
              <Link className="btn-pill btn-ghost-dark" href={LINKS.gettingStarted}>
                Getting Started
              </Link>
            </div>
          </div>

          <div className="pipeline-card" aria-label="Interactive Brevox pipeline preview">
            <div className="pipeline-top">
              <span className="pipeline-title">Live Dictation Pipeline</span>
              <button type="button" className="pipeline-replay" onClick={runPipelineDemo}>
                Replay Pipeline ↻
              </button>
            </div>
            <div className="pipeline-nodes">
              {PIPELINE_STAGES.map((stage, idx) => (
                <div
                  key={stage.step}
                  className={`pipe-node${idx <= pipeStep ? " is-lit" : ""}`}
                >
                  <span className="pipe-step">{stage.step}</span>
                  <span className="pipe-name">{stage.name}</span>
                </div>
              ))}
            </div>
            <div className="pipeline-console">
              <span className="console-label">{currentPipeStage.label}</span>
              <div style={{ whiteSpace: "pre-wrap" }}>{currentPipeStage.output}</div>
            </div>
          </div>
        </article>

        {/* Beat 3: 5 Prompt Modes (Light) */}
        <article
          className="copy-beat copy-split beat-light"
          id="copy-3"
          ref={(el) => {
            copyRefs.current[1] = el;
          }}
        >
          <div>
            <span className="beat-kicker">/ 03 · 5 Prompt Modes</span>
            <h2>Formatted for how you actually work.</h2>
            <p>
              Switch modes instantly from the system tray or settings—from dense CLI Agent
              blocks and structured Bug Reports to verbatim Clean Dictation or your own
              Custom instructions.
            </p>
            <div className="beat-metrics">
              <span className="metric-pill">Esc to cancel</span>
              <span className="metric-pill">Last 20 local history</span>
            </div>
          </div>

          <div className="modes-panel" role="region" aria-label="Brevox prompt modes">
            <div className="modes-list" role="tablist" aria-label="Prompt modes">
              {PROMPT_MODES.map((mode) => {
                const active = mode.id === selectedMode;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    className={`mode-row${active ? " is-selected" : ""}`}
                    role="tab"
                    aria-selected={active}
                    onClick={() => setSelectedMode(mode.id)}
                  >
                    <span className="mode-row-left">
                      <span className="mode-num">{mode.num}</span>
                      <span className="mode-title">{mode.title}</span>
                    </span>
                    <span className="mode-desc">{mode.description}</span>
                  </button>
                );
              })}
            </div>
            <div className="mode-preview">{currentMode.output}</div>
          </div>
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
              <Link className="btn-pill btn-ghost-dark" href={LINKS.privacy}>
                Read Privacy Architecture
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
          <div className="alt-formats-row">
            <span>{target.shortLabel}</span>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              className="alt-formats-link"
              onClick={() => openInstall(target.installTab)}
            >
              Other formats &amp; CLI
            </button>
          </div>
          <div className="finale-links">
            <Link href={LINKS.docs}>Docs</Link>
            <Link href={LINKS.gettingStarted}>Getting Started</Link>
            <Link href={LINKS.usage}>Usage</Link>
            <Link href={LINKS.troubleshooting}>Troubleshooting</Link>
            <Link href={LINKS.privacy}>Privacy</Link>
            <a href={LINKS.llms}>llms.txt</a>
          </div>
        </article>
      </main>

      {/* Virtual Scroll Spacer (540vh) */}
      <div id="scroll-track" ref={scrollTrackRef} aria-hidden="true" />

      {/* AGYOS Signature Footer */}
      <footer className="site-footer" id="site-footer" ref={footerRef}>
        <div className="footer-shell">
          <div className="footer-top">
            <div className="footer-tagline">
              © 2026 Brevox — Speak once. Get a perfect prompt.
            </div>
            <nav className="footer-links" aria-label="Footer links">
              <Link href={LINKS.docs}>Docs</Link>
              <Link href={LINKS.privacy}>Privacy</Link>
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
