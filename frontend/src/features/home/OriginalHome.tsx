"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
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
  const copyRefs = useRef<Array<HTMLElement | null>>([null, null, null, null, null]);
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
  const [copiedState, setCopiedState] = useState<"none" | "pill" | "bar">("none");
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      for (const id of pipeTimersRef.current) clearTimeout(id);
      if (copyTimerRef.current !== null) clearTimeout(copyTimerRef.current);
    };
  }, []);

  async function handleCopyCommand(source: "pill" | "bar") {
    await copyTextToClipboard(target.oneLineCommand);
    setCopiedState(source);
    if (copyTimerRef.current !== null) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => setCopiedState("none"), 1600);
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

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const isCoarsePointer = window.matchMedia("(pointer: coarse)").matches;

    let targetP = 0;
    let currentP = 0;
    let pointerTargetX = 0;
    let pointerTargetY = 0;
    let pointerX = 0;
    let pointerY = 0;
    let rafId: number | null = null;
    let disposed = false;

    const getScrollY = () =>
      window.scrollY || document.documentElement.scrollTop || document.body.scrollTop || 0;

    const getTrackMaxScroll = () => {
      const trackH = scrollTrackRef.current?.offsetHeight || window.innerHeight * 6.2;
      return Math.max(1, trackH - window.innerHeight);
    };

    const computeTargetP = () => clamp(getScrollY() / getTrackMaxScroll(), 0, 1);

    const setSceneState = (
      sceneEl: HTMLElement | null,
      active: boolean,
      clipPath: string | null,
    ) => {
      if (!sceneEl) return;
      sceneEl.classList.toggle("is-active", active);
      sceneEl.style.clipPath = active && clipPath ? clipPath : "none";
      const children = sceneEl.querySelectorAll<HTMLElement>(".layer");
      for (let i = 0; i < children.length; i++) {
        children[i].style.willChange = active ? "transform" : "auto";
        if (!active) children[i].style.filter = "none";
      }
    };

    const applyCopyBeat = (el: HTMLElement | null, opacity: number) => {
      if (!el) return;
      const yOffset = (1 - opacity) * 18;
      el.style.opacity = opacity.toFixed(4);
      if (el.classList.contains("copy-center")) {
        el.style.transform = `translate(-50%, calc(-50% + ${yOffset.toFixed(2)}px))`;
      } else {
        el.style.transform = `translateY(calc(-50% + ${yOffset.toFixed(2)}px))`;
      }
      el.classList.toggle("is-interactive", opacity > 0.45);
    };

    const render = (p: number, px: number, py: number) => {
      const pScale = reducedMotion || isCoarsePointer ? 0 : 1;
      const dx = px * 28 * pScale;
      const dy = py * 20 * pScale;

      const hdrAlpha = smoothstep(0.035, 0.068, p);
      if (headerRef.current) {
        headerRef.current.style.opacity = hdrAlpha.toFixed(3);
        headerRef.current.classList.toggle("is-visible", hdrAlpha > 0.05);
      }

      const inDarkScene = (p >= 0.21 && p < 0.41) || (p >= 0.645 && p < 0.875);
      if (headerRef.current) {
        headerRef.current.classList.toggle("is-dark-scene", inDarkScene);
        headerRef.current.classList.toggle("is-light-scene", !inDarkScene);
      }
      if (railRef.current) {
        railRef.current.classList.toggle("is-dark-scene", inDarkScene);
        railRef.current.classList.toggle("is-light-scene", !inDarkScene);
      }

      if (footerRef.current && railRef.current) {
        const footerRect = footerRef.current.getBoundingClientRect();
        railRef.current.classList.toggle(
          "is-footer-covered",
          footerRect.top < window.innerHeight * 0.65,
        );
      }

      let activeIdx = 0;
      if (p >= 0.85) activeIdx = 4;
      else if (p >= 0.63) activeIdx = 3;
      else if (p >= 0.41) activeIdx = 2;
      else if (p >= 0.19) activeIdx = 1;
      railBtnRefs.current.forEach((btn, idx) => {
        btn?.classList.toggle("is-active", idx === activeIdx);
      });

      /* Scene 1 (0.00 - 0.22) */
      const s1Active = p < 0.225;
      setSceneState(sceneRefs.current[0], s1Active, null);
      if (s1InteractiveRef.current) {
        s1InteractiveRef.current.classList.toggle("is-inert", p >= 0.055);
      }
      if (s1Active) {
        const t1 = clamp(p / 0.22, 0, 1);
        const titleFade = 1 - smoothstep(0.025, 0.068, p);
        const titleDrift = reducedMotion ? 0 : mix(0, -14, smoothstep(0.0, 0.09, p));
        if (coverTitleRef.current) {
          coverTitleRef.current.style.opacity = titleFade.toFixed(3);
          coverTitleRef.current.style.transform = `translate(calc(-50% + ${(dx * 0.55).toFixed(2)}px), calc(-50% + ${titleDrift.toFixed(2)}% + ${(dy * 0.35).toFixed(2)}px))`;
        }
        if (s1BgRef.current) {
          s1BgRef.current.style.transform = `translate3d(${(dx * 0.32).toFixed(2)}px, ${(dy * 0.22).toFixed(2)}px, 0)`;
        }
        if (s1MidRef.current) {
          s1MidRef.current.style.transform = `translate3d(${(dx * 0.9).toFixed(2)}px, ${(dy * 0.42 - t1 * 18).toFixed(2)}px, 0)`;
        }
        const nearX = reducedMotion ? 0 : mix(0, -9.5, t1);
        const nearBlur = reducedMotion ? 0 : mix(0, 2.8, t1);
        if (s1NearRef.current) {
          s1NearRef.current.style.transform = `translate3d(calc(${nearX.toFixed(2)}% + ${(dx * -1.5).toFixed(2)}px), ${(dy * -0.7).toFixed(2)}px, 0)`;
          s1NearRef.current.style.filter =
            nearBlur > 0.05 ? `blur(${nearBlur.toFixed(2)}px)` : "none";
        }
      }

      /* Wipe 1 (0.16 - 0.22) */
      const w1Active = p >= 0.16 && p <= 0.225;
      w1Ref.current?.classList.toggle("is-active", w1Active);
      let seamLeft = 100;
      if (p > 0.22) seamLeft = 0;
      else if (w1Active) {
        const wt1 = smoothstep(0.16, 0.22, p);
        const pierX = mix(68, -68, wt1);
        if (w1ElRef.current) {
          w1ElRef.current.style.transform = `translate3d(${pierX.toFixed(2)}vw, 0, 0)`;
        }
        seamLeft = clamp(mix(100, 0, wt1), 0, 100);
      }

      /* Wipe 2 (0.38 - 0.44) */
      const w2Active = p >= 0.38 && p <= 0.445;
      w2Ref.current?.classList.toggle("is-active", w2Active);
      const wt2 = clamp((p - 0.38) / 0.06, 0, 1);
      if (w2Active) {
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

      /* Scene 2 (0.16 - 0.41) */
      const s2Active = p >= 0.16 && p < 0.41;
      setSceneState(
        sceneRefs.current[1],
        s2Active,
        p < 0.22 ? `inset(0 0 0 ${seamLeft.toFixed(2)}%)` : null,
      );
      if (s2Active) {
        const t2 = clamp((p - 0.16) / 0.25, 0, 1);
        const partX = reducedMotion ? 0 : mix(0, 10.5, t2);
        if (s2BgRef.current) {
          s2BgRef.current.style.transform = `translate3d(${(dx * 0.32).toFixed(2)}px, ${(dy * 0.22).toFixed(2)}px, 0)`;
        }
        if (s2NearLRef.current) {
          s2NearLRef.current.style.transform = `translate3d(calc(${(-partX).toFixed(2)}% + ${(dx * -1.4).toFixed(2)}px), ${(dy * -0.6).toFixed(2)}px, 0)`;
        }
        if (s2NearRRef.current) {
          s2NearRRef.current.style.transform = `translate3d(calc(${partX.toFixed(2)}% + ${(dx * 1.4).toFixed(2)}px), ${(dy * -0.6).toFixed(2)}px, 0)`;
        }
      }

      /* Scene 3 (0.41 - 0.665) */
      const s3Active = p >= 0.41 && p <= 0.665;
      setSceneState(sceneRefs.current[2], s3Active, null);
      if (s3Active) {
        const t3 = clamp((p - 0.44) / 0.22, 0, 1);
        const unblur = reducedMotion ? 0 : mix(2.2, 0, clamp(t3 / 0.35, 0, 1));
        if (s3BgRef.current) {
          s3BgRef.current.style.transform = `translate3d(${(dx * 0.3).toFixed(2)}px, ${(dy * 0.2).toFixed(2)}px, 0)`;
        }
        if (s3NearRef.current) {
          s3NearRef.current.style.transform = `translate3d(${(dx * -1.4).toFixed(2)}px, ${(dy * -0.6).toFixed(2)}px, 0)`;
          s3NearRef.current.style.filter =
            unblur > 0.05 ? `blur(${unblur.toFixed(2)}px)` : "none";
        }
      }

      /* Wipe 3 (0.60 - 0.66) */
      const w3Active = p >= 0.6 && p <= 0.665;
      w3Ref.current?.classList.toggle("is-active", w3Active);
      let seamTop = 100;
      if (p > 0.66) seamTop = 0;
      else if (w3Active) {
        const wt3 = smoothstep(0.6, 0.66, p);
        const slabY = mix(62, -71, wt3);
        if (w3ElRef.current) {
          w3ElRef.current.style.transform = `translate3d(0, ${slabY.toFixed(2)}vh, 0)`;
        }
        seamTop = clamp(mix(100, 0, wt3), 0, 100);
      }

      /* Scene 4 (0.60 - 0.885) */
      const s4Active = p >= 0.6 && p <= 0.885;
      setSceneState(
        sceneRefs.current[3],
        s4Active,
        p < 0.66 ? `inset(${seamTop.toFixed(2)}% 0 0 0)` : null,
      );
      if (s4Active) {
        if (s4BgRef.current) {
          s4BgRef.current.style.transform = `translate3d(${(dx * 0.32).toFixed(2)}px, ${(dy * 0.22).toFixed(2)}px, 0)`;
        }
        if (s4NearRef.current) {
          s4NearRef.current.style.transform = `translate3d(${(dx * -1.5).toFixed(2)}px, ${(dy * -0.65).toFixed(2)}px, 0)`;
        }
      }

      /* Wipe 4 (0.82 - 0.88) */
      const w4Active = p >= 0.82 && p <= 0.885;
      w4Ref.current?.classList.toggle("is-active", w4Active);
      let seamRight = 100;
      if (p > 0.88) seamRight = 0;
      else if (w4Active) {
        const wt4 = smoothstep(0.82, 0.88, p);
        const mullionX = mix(-68, 68, wt4);
        if (w4ElRef.current) {
          w4ElRef.current.style.transform = `translate3d(${mullionX.toFixed(2)}vw, 0, 0)`;
        }
        seamRight = clamp(mix(100, 0, wt4), 0, 100);
      }

      /* Scene 5 (0.82 - 1.00) */
      const s5Active = p >= 0.82;
      setSceneState(
        sceneRefs.current[4],
        s5Active,
        p < 0.88 ? `inset(0 ${seamRight.toFixed(2)}% 0 0)` : null,
      );
      if (s5Active) {
        if (s5BgRef.current) {
          s5BgRef.current.style.transform = `translate3d(${(dx * 0.3).toFixed(2)}px, ${(dy * 0.2).toFixed(2)}px, 0)`;
        }
        if (s5MidRef.current) {
          s5MidRef.current.style.transform = `translate3d(${(dx * 0.85).toFixed(2)}px, ${(dy * 0.4).toFixed(2)}px, 0)`;
        }
      }

      applyCopyBeat(copyRefs.current[0], bandFade(p, 0.055, 0.075, 0.145, 0.162));
      applyCopyBeat(copyRefs.current[1], bandFade(p, 0.215, 0.24, 0.365, 0.382));
      applyCopyBeat(copyRefs.current[2], bandFade(p, 0.435, 0.46, 0.585, 0.602));
      applyCopyBeat(copyRefs.current[3], bandFade(p, 0.655, 0.68, 0.805, 0.822));
      applyCopyBeat(copyRefs.current[4], bandFade(p, 0.875, 0.905, null, null));
    };

    const tick = () => {
      rafId = null;
      if (disposed) return;

      const lerpScroll = reducedMotion ? 1 : 0.16;
      const lerpPtr = reducedMotion ? 1 : 0.12;
      const dp = targetP - currentP;
      const dpx = pointerTargetX - pointerX;
      const dpy = pointerTargetY - pointerY;

      currentP += dp * lerpScroll;
      pointerX += dpx * lerpPtr;
      pointerY += dpy * lerpPtr;

      try {
        render(currentP, pointerX, pointerY);
      } finally {
        if (
          !disposed &&
          (Math.abs(dp) > 0.0002 || Math.abs(dpx) > 0.001 || Math.abs(dpy) > 0.001)
        ) {
          rafId = requestAnimationFrame(tick);
        } else if (!disposed) {
          currentP = targetP;
          pointerX = pointerTargetX;
          pointerY = pointerTargetY;
          render(currentP, pointerX, pointerY);
        }
      }
    };

    const schedule = () => {
      if (rafId === null && !disposed) {
        rafId = requestAnimationFrame(tick);
      }
    };

    jumpToRef.current = (pVal: number) => {
      const y = Math.round(pVal * getTrackMaxScroll());
      targetP = clamp(pVal, 0, 1);
      window.scrollTo({ top: y, behavior: reducedMotion ? "auto" : "smooth" });
      schedule();
    };

    const onScroll = () => {
      targetP = computeTargetP();
      schedule();
    };

    const onResize = () => {
      targetP = computeTargetP();
      schedule();
    };

    const onPointerMove = (ev: PointerEvent) => {
      pointerTargetX = (ev.clientX / window.innerWidth) * 2 - 1;
      pointerTargetY = (ev.clientY / window.innerHeight) * 2 - 1;
      schedule();
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });
    if (!isCoarsePointer && !reducedMotion) {
      window.addEventListener("pointermove", onPointerMove, { passive: true });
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

    let io: IntersectionObserver | null = null;
    if (footerWordmarkRef.current && "IntersectionObserver" in window && !reducedMotion) {
      io = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              footerWordmarkRef.current?.classList.add("in-view");
              io?.disconnect();
              break;
            }
          }
        },
        { threshold: 0.2 },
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
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointermove", onPointerMove);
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
        <a href="#top" className="hdr-brand" onClick={scrollToTop}>
          <span className="hdr-pill-badge">B</span>
          <span>BREVOX</span>
        </a>
        <nav className="hdr-nav" aria-label="Primary navigation">
          <a
            className="hdr-link hdr-docs"
            href={LINKS.docs}
            target="_blank"
            rel="noopener noreferrer"
          >
            Docs
          </a>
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
          { p: 0.09, label: "01 Overview", aria: "Jump to Overview" },
          { p: 0.29, label: "02 Pipeline", aria: "Jump to Pipeline" },
          { p: 0.52, label: "03 Modes", aria: "Jump to Prompt Modes" },
          { p: 0.74, label: "04 Privacy", aria: "Jump to Privacy" },
          { p: 0.95, label: "05 Install", aria: "Jump to Download" },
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
                  <div ref={s1InteractiveRef} className="s1-interactive flex flex-col items-center">
                    <button
                      type="button"
                      className="brevox-pill-float"
                      aria-live="polite"
                      title={`Click to copy ${target.commandLabel} one-line install command`}
                      onClick={() => handleCopyCommand("pill")}
                    >
                      <span className="pill-b-glyph">B</span>
                      <span className="pill-wave" aria-hidden="true">
                        <span />
                        <span />
                        <span />
                        <span />
                        <span />
                      </span>
                      <span
                        className={`pill-hotkey${copiedState === "pill" ? " is-copied" : ""}`}
                      >
                        {copiedState === "pill" ? "Copied!" : "Ctrl+Shift+Space"}
                      </span>
                    </button>

                    <div className="s1-cmd-bar" aria-label="One-line install command">
                      <code className="s1-cmd-code">{target.oneLineCommand}</code>
                      <button
                        type="button"
                        className="copy-btn"
                        data-copied={copiedState === "bar" ? "true" : undefined}
                        onClick={() => handleCopyCommand("bar")}
                      >
                        {copiedState === "bar" ? "Copied" : "Copy"}
                      </button>
                    </div>
                  </div>

                  <svg
                    viewBox="0 0 720 180"
                    aria-hidden="true"
                    style={{
                      width: "100%",
                      height: "auto",
                      display: "block",
                      filter: "drop-shadow(0 28px 40px rgba(5,5,5,0.14))",
                    }}
                  >
                    <rect
                      x="60"
                      y="28"
                      width="600"
                      height="112"
                      rx="18"
                      fill="#0d0d0d"
                      stroke="#262626"
                      strokeWidth="1.5"
                    />
                    <rect
                      x="84"
                      y="48"
                      width="552"
                      height="72"
                      rx="10"
                      fill="#151515"
                      stroke="#2a2a2a"
                      strokeWidth="1"
                    />
                    <g stroke="#343434" strokeWidth="2" strokeLinecap="round">
                      <line x1="118" y1="70" x2="118" y2="98" />
                      <line x1="132" y1="64" x2="132" y2="104" />
                      <line x1="146" y1="70" x2="146" y2="98" />
                      <line x1="574" y1="70" x2="574" y2="98" />
                      <line x1="588" y1="64" x2="588" y2="104" />
                      <line x1="602" y1="70" x2="602" y2="98" />
                    </g>
                    <rect x="270" y="79" width="180" height="10" rx="5" fill="#262626" />
                    <rect x="318" y="79" width="84" height="10" rx="5" fill="#ffffff" />
                    <rect x="16" y="140" width="688" height="14" rx="7" fill="#dcdcdc" />
                  </svg>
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
        {/* Beat 1: Overview (Light) */}
        <article
          className="copy-beat copy-left beat-light"
          id="copy-1"
          ref={(el) => {
            copyRefs.current[0] = el;
          }}
        >
          <span className="beat-kicker">{VERSION_LABEL} · MIT · Tauri v2</span>
          <h2>Speak once. Get a perfect prompt.</h2>
          <p>
            Voice-to-prompt dictation powered by Gemini. Press{" "}
            <button
              type="button"
              className="inline-kbd-btn"
              title={`Click to copy ${target.commandLabel} one-line install command`}
              onClick={() => handleCopyCommand("pill")}
            >
              {copiedState === "pill" ? "Copied!" : "Ctrl+Shift+Space"}
            </button>{" "}
            or click the top-center <strong>B</strong> pill to capture speech, format it
            cleanly, and paste straight into any app.
          </p>
          <div className="beat-metrics">
            <span className="metric-pill">&lt; 15 MB binary</span>
            <span className="metric-pill">&lt; 80 MB idle RAM</span>
            <span className="metric-pill">Linux · macOS · Windows</span>
          </div>
          <div className="btn-row">
            <a
              href={target.downloadUrl}
              rel="noopener noreferrer"
              target={target.artifactFile ? undefined : "_blank"}
              className="btn-pill btn-solid-dark"
              title={target.shortLabel}
            >
              {target.downloadLabel}
            </a>
            <a
              className="btn-pill btn-ghost-light"
              href={LINKS.repo}
              target="_blank"
              rel="noopener noreferrer"
            >
              View Source ↗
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
              Other formats &amp; SHA-256
            </button>
          </div>
        </article>

        {/* Beat 2: Two-Stage Gemini Pipeline (Dark) */}
        <article
          className="copy-beat copy-split beat-dark"
          id="copy-2"
          ref={(el) => {
            copyRefs.current[1] = el;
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
                Getting Started ↗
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
            copyRefs.current[2] = el;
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
            copyRefs.current[3] = el;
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
                Read Privacy Architecture ↗
              </Link>
            </div>
          </div>
        </article>

        {/* Beat 5: Finale (Light) */}
        <article
          className="copy-beat copy-center beat-light"
          id="copy-5"
          ref={(el) => {
            copyRefs.current[4] = el;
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
            <Link href={LINKS.gettingStarted}>Getting Started</Link>
            <a href={LINKS.usage} target="_blank" rel="noopener noreferrer">
              Usage
            </a>
            <a href={LINKS.troubleshooting} target="_blank" rel="noopener noreferrer">
              Troubleshooting
            </a>
            <Link href={LINKS.privacy}>Privacy</Link>
            <a href={LINKS.llms}>llms.txt</a>
          </div>
        </article>
      </main>

      {/* Virtual Scroll Spacer (620vh) */}
      <div id="scroll-track" ref={scrollTrackRef} aria-hidden="true" />

      {/* AGYOS Signature Footer */}
      <footer className="site-footer" id="site-footer" ref={footerRef}>
        <div className="footer-shell">
          <div className="footer-top">
            <div className="footer-tagline">
              © 2026 Brevox — Speak once. Get a perfect prompt.
            </div>
            <nav className="footer-links" aria-label="Footer links">
              <a href={LINKS.docs} target="_blank" rel="noopener noreferrer">
                Docs
              </a>
              <Link href={LINKS.privacy}>Privacy</Link>
              <a href={LINKS.troubleshooting} target="_blank" rel="noopener noreferrer">
                Troubleshooting
              </a>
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
