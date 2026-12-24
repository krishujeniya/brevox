"use client";

import Link from "next/link";
import Image from "next/image";

/* Scene jumps are owned by OriginalHome's scroll engine. These islands live
   inside server-rendered header/footer chrome, so they request a jump via a
   window event instead of touching engine refs. */
const SCENE_JUMP_EVENT = "brevox:scene-jump";

export function jumpToScene(p: number) {
  window.dispatchEvent(new CustomEvent(SCENE_JUMP_EVENT, { detail: p }));
}

export function BrandHomeLink() {
  return (
    <Link
      href="/"
      className="hdr-brand"
      onClick={(ev) => {
        ev.preventDefault();
        jumpToScene(0);
      }}
      prefetch={false}
    >
      <Image
        className="hdr-pill-badge-img"
        src="/images/brevox-icon.svg"
        alt=""
        width={22}
        height={22}
      />
      <span>BREVOX</span>
    </Link>
  );
}

export function BackToTopButton() {
  return (
    <button
      type="button"
      className="back-top"
      onClick={() => jumpToScene(0)}
    >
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
  );
}
