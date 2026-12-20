"use client";

import Link from "next/link";
import Image from "next/image";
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
  const s1InteractiveRef = useRef<HTMLDivElement | null>(null);

  const sceneRefs = useRef<Array<HTMLElement | null>>([null, null, null, null, null]);
  const copyRefs = useRef<Array<HTMLElement | null>>([null, null, null, null]);
  const railBtnRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const w1Ref = useRef<HTMLDivElement | null>(null);
  const w2Ref = useRef<HTMLDivElement | null>(null);
  const w3Ref = useRef<HTMLDivElement | null>(null);
  const w4Ref = useRef<HTMLDivElement | null>(null);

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
      const ok = await copyTextToClipboard(commandRef.current);
      if (!ok) return;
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
    const ok = await copyTextToClipboard(commandRef.current);
    if (!ok) return;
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

    const PTR_K = 14;
    const PTR_EPS = 0.008;
    const SCROLL_IDLE_MS = 80;
    const JUMP_DURATION_MS = 480;

    let targetP = 0;
    let currentP = 0;
    let pointerTargetX = 0;
    let pointerTargetY = 0;
    let pointerX = 0;
    let pointerY = 0;
    let rafId: number | null = null;
    let jumpRafId: number | null = null;
    let lastTickMs = 0;
    let lastScrollMs = -SCROLL_IDLE_MS;
    let scrollIdleTimer: ReturnType<typeof setTimeout> | null = null;
    let isScrolling = false;
    let disposed = false;

    const cancelJump = () => {
      if (jumpRafId !== null) {
        cancelAnimationFrame(jumpRafId);
        jumpRafId = null;
      }
    };

    const setScrolling = (next: boolean) => {
      if (isScrolling === next) return;
      isScrolling = next;
      rootRef.current?.classList.toggle("is-scrolling", next);
    };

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

    // Cached discrete DOM state so unchanged properties/classes are never rewritten mid-frame.
    const prevSceneActive = [true, false, false, false, false];
    const prevWipeActive = [false, false, false, false];
    const prevCopyVisible: Array<boolean | null> = [null, null, null, null];
    const prevCopyInteractive: Array<boolean | null> = [null, null, null, null];
    let prevP = -1;
    let prevDx = 0;
    let prevDy = 0;
    let prevHdrVisible = false;
    let prevInDarkScene: boolean | null = null;
    let prevActiveIdx = -1;
    let prevS1Inert: boolean | null = null;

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

    const applyCopyBeatState = (index: number, opacity: number) => {
      const el = copyRefs.current[index];
      if (!el) return;
      const isVisible = opacity > 0.004;
      if (prevCopyVisible[index] !== isVisible) {
        prevCopyVisible[index] = isVisible;
        el.classList.toggle("is-visible", isVisible);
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

    // Time/space: O(1) math and 1 CSS custom property write (--p) per vsync frame (60/120/144Hz).
    const render = (p: number, px: number, py: number, allowPointerWrite: boolean) => {
      const rootEl = rootRef.current;
      if (rootEl) {
        if (Math.abs(p - prevP) >= 0.00005) {
          prevP = p;
          rootEl.style.setProperty("--p", p.toFixed(5));
        }

        if (allowPointerWrite && !reducedMotion && !isCoarsePointer) {
          const dx = px * 14;
          const dy = py * 10;
          if (Math.abs(dx - prevDx) >= 0.05) {
            prevDx = dx;
            rootEl.style.setProperty("--dx", `${dx.toFixed(2)}px`);
          }
          if (Math.abs(dy - prevDy) >= 0.05) {
            prevDy = dy;
            rootEl.style.setProperty("--dy", `${dy.toFixed(2)}px`);
          }
        }
      }

      const hdrAlpha = smoothstep(0.04, 0.085, p);
      const hdrVisible = hdrAlpha > 0.05;
      if (headerRef.current && prevHdrVisible !== hdrVisible) {
        prevHdrVisible = hdrVisible;
        headerRef.current.classList.toggle("is-visible", hdrVisible);
      }

      const inDarkScene = (p >= 0.125 && p < 0.375) || (p >= 0.615 && p < 0.835);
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

      setSceneActive(0, p < 0.162);
      const s1Inert = p >= 0.085;
      if (s1InteractiveRef.current && prevS1Inert !== s1Inert) {
        prevS1Inert = s1Inert;
        s1InteractiveRef.current.classList.toggle("is-inert", s1Inert);
      }

      // Scenes 1/2/4/5 stay pre-warmed off-screen; wipes stay mounted with opacity:0 outside windows
      // (zero visibility-flip stalls on fast flicks, zero 48px shadow leak).
      setWipeActive(0, w1Ref.current, p >= 0.088 && p <= 0.162);
      setSceneActive(1, p >= 0.02 && p < 0.375);
      setWipeActive(1, w2Ref.current, p >= 0.338 && p <= 0.412);
      setSceneActive(2, p >= 0.375 && p < 0.72);
      setWipeActive(2, w3Ref.current, p >= 0.578 && p <= 0.652);
      setSceneActive(3, p >= 0.50 && p < 0.94);
      setWipeActive(3, w4Ref.current, p >= 0.798 && p <= 0.872);
      setSceneActive(4, p >= 0.72);

      applyCopyBeatState(0, bandFade(p, 0.165, 0.2, 0.305, 0.338));
      applyCopyBeatState(1, bandFade(p, 0.415, 0.45, 0.545, 0.578));
      applyCopyBeatState(2, bandFade(p, 0.655, 0.69, 0.765, 0.798));
      applyCopyBeatState(3, bandFade(p, 0.875, 0.91, null, null));
    };

    // 1:1 scroll tracking + refresh-rate-adaptive pointer damping (60Hz / 120Hz / 144Hz).
    const tick = (now: number) => {
      rafId = null;
      if (disposed || document.hidden) {
        lastTickMs = 0;
        return;
      }

      // First frame anchors the vsync clock without assuming 1/60s (avoids 2.4x jump on 144Hz).
      const hasPrevTick = lastTickMs > 0;
      const dt = hasPrevTick ? Math.min(0.05, Math.max(0.002, (now - lastTickMs) / 1000)) : 0;
      lastTickMs = now;

      currentP = targetP;
      const scrollCooling = now - lastScrollMs < SCROLL_IDLE_MS;

      if (reducedMotion) {
        pointerX = 0;
        pointerY = 0;
      }

      const gatePointer = scrollCooling;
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

      if (!scrollCooling) {
        setScrolling(false);
      }

      const settled = gatePointer || ptrSettled;
      if (settled) {
        lastTickMs = 0;
      }

      render(currentP, pointerX, pointerY, !gatePointer);

      if (!disposed && !settled) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const schedule = () => {
      if (rafId === null && !disposed && !document.hidden) {
        rafId = requestAnimationFrame(tick);
      }
    };

    // Single reusable timer avoids clearTimeout/setTimeout churn at 144Hz scroll rates.
    const checkScrollIdle = () => {
      scrollIdleTimer = null;
      const remaining = SCROLL_IDLE_MS - (performance.now() - lastScrollMs);
      if (remaining > 1) {
        scrollIdleTimer = setTimeout(checkScrollIdle, remaining);
      } else {
        setScrolling(false);
      }
    };

    const bumpScrollActivity = () => {
      lastScrollMs = performance.now();
      setScrolling(true);
      if (scrollIdleTimer === null) {
        scrollIdleTimer = setTimeout(checkScrollIdle, SCROLL_IDLE_MS);
      }
    };

    // One-shot easeOutCubic animation locked strictly to the vsync rAF timestamp clock.
    jumpToRef.current = (pVal: number) => {
      cancelJump();
      const clamped = clamp(pVal, 0, 1);
      const destY = clamped * trackMaxScroll;
      const startY = getScrollY();
      if (reducedMotion || Math.abs(destY - startY) < 2) {
        targetP = clamped;
        currentP = clamped;
        window.scrollTo({ top: Math.round(destY), behavior: "auto" });
        render(currentP, 0, 0, false);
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
        window.scrollTo({ top: nextY, behavior: "auto" });
        targetP = clamp(nextY / trackMaxScroll, 0, 1);
        currentP = targetP;
        bumpScrollActivity();
        render(currentP, pointerX, pointerY, false);
        if (u < 1) {
          jumpRafId = requestAnimationFrame(stepJump);
        }
      };
      jumpRafId = requestAnimationFrame(stepJump);
    };

    // Immediate 0-frame-lag scroll sync (no rAF delay on fast wheel/trackpad/scrollbar flicks).
    const onScroll = () => {
      targetP = computeTargetP();
      currentP = targetP;
      bumpScrollActivity();
      render(currentP, pointerX, pointerY, false);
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
      targetP = computeTargetP();
      schedule();
    };

    const onPointerMove = (ev: PointerEvent) => {
      if (document.hidden || performance.now() - lastScrollMs < SCROLL_IDLE_MS) {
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
        lastTickMs = 0;
        setScrolling(false);
        rootRef.current?.classList.add("is-doc-hidden");
      } else {
        rootRef.current?.classList.remove("is-doc-hidden");
        targetP = computeTargetP();
        currentP = targetP;
        lastTickMs = 0;
        render(currentP, pointerX, pointerY, false);
      }
    };

    const onMotionPrefChange = (ev: MediaQueryListEvent) => {
      reducedMotion = ev.matches;
      if (reducedMotion) {
        cancelJump();
        pointerTargetX = 0;
        pointerTargetY = 0;
        pointerX = 0;
        pointerY = 0;
        prevDx = 0;
        prevDy = 0;
        rootRef.current?.style.setProperty("--dx", "0px");
        rootRef.current?.style.setProperty("--dy", "0px");
        window.removeEventListener("pointermove", onPointerMove);
        document.documentElement.classList.remove("has-motion");
        footerWordmarkRef.current?.classList.add("in-view");
      } else {
        document.documentElement.classList.add("has-motion");
        if (!isCoarsePointer) {
          window.addEventListener("pointermove", onPointerMove, { passive: true });
        }
      }
      render(targetP, pointerX, pointerY, false);
    };

    reducedMotionMq.addEventListener("change", onMotionPrefChange);
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("scroll", onScroll, { passive: true });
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
        targetP = computeTargetP();
        schedule();
      });
      resizeObserver.observe(scrollTrackRef.current);
    }

    targetP = computeTargetP();
    currentP = targetP;
    render(currentP, 0, 0, false);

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
        { threshold: 0.25 },
      );
      io.observe(footerWordmarkRef.current);
    } else {
      footerWordmarkRef.current?.classList.add("in-view");
    }

    return () => {
      disposed = true;
      cancelJump();
      clearTimeout(loaderTimer);
      if (scrollIdleTimer !== null) clearTimeout(scrollIdleTimer);
      if (rafId !== null) cancelAnimationFrame(rafId);
      io?.disconnect();
      footerRailObserver?.disconnect();
      resizeObserver?.disconnect();
      reducedMotionMq.removeEventListener("change", onMotionPrefChange);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("wheel", onUserScrollIntent);
      window.removeEventListener("touchstart", onUserScrollIntent);
      window.removeEventListener("keydown", onNavKeyDown);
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
      <noscript>
        <style>{"#stage-loader{display:none}"}</style>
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
          <Image
            className="hdr-pill-badge-img"
            src="/images/brevox-icon.svg"
            alt=""
            width={22}
            height={22}
          />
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
            <div className="layer z-scene s1-wall" aria-hidden="true">
              <div className="s1-beam" />
              <div className="s1-floor" />
            </div>

            <h1 id="cover-title">
              BREVOX
            </h1>

            <div className="layer z-mid">
              <div className="s1-console-wrap">
                <p className="s1-tagline">
                  Voice-to-prompt dictation — speak once, get a perfect prompt.
                  RAM-only audio, your Gemini key, zero telemetry.
                </p>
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
            <div className="scene-content">
              <div className="layer z-scene s2-room">
                <div className="s2-ring" />
              </div>
              <div className="edge-bar edge-bar-s2-l z-near" />
              <div className="edge-bar edge-bar-s2-r z-near" />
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
            <div className="layer z-scene s3-wall">
              <div className="s3-beam" />
            </div>
            <div className="edge-bar edge-bar-s3-r z-near" />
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
            <div className="scene-content">
              <div className="layer z-scene s4-room">
                <div className="s4-frame" />
              </div>
              <div className="edge-bar edge-bar-s4-l z-near" />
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
            <div className="scene-content">
              <div className="layer z-scene s5-terrace">
                <div className="s5-floor" />
                <div className="s5-ring" />
              </div>
              <div className="s5-plinth-bar z-mid" />
            </div>
          </section>

          {/* 4 Architectural Wipes (z-index: 12) */}
          <div className="z-wipe" id="wipe-1" ref={w1Ref} aria-hidden="true">
            <div className="wipe-pier" />
          </div>
          <div className="z-wipe" id="wipe-2" ref={w2Ref} aria-hidden="true">
            <div className="wipe-door wipe-door-left" />
            <div className="wipe-door wipe-door-right" />
          </div>
          <div className="z-wipe" id="wipe-3" ref={w3Ref} aria-hidden="true">
            <div className="wipe-slab" />
          </div>
          <div className="z-wipe" id="wipe-4" ref={w4Ref} aria-hidden="true">
            <div className="wipe-mullion" />
          </div>
        </div>
      </div>

      {/* Copy Beats Stage (z-index: 25) */}
      <main className="copy-stage" id="top">
        <span id="main-content" className="sr-only" tabIndex={-1} />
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
              <Link href={LINKS.gettingStarted}>Getting Started</Link>
              <Link href={LINKS.usage}>Usage</Link>
              <Link href={LINKS.changelog}>Changelog</Link>
              <Link href={LINKS.privacy}>Privacy</Link>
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
