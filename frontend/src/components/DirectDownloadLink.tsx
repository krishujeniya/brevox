"use client";

import { BREVOX_TAG } from "@/lib/generated-meta";
import { usePlatformTarget } from "@/lib/platform-download";

type DirectDownloadLinkProps = {
  children?: React.ReactNode;
  className?: string;
};

export function DirectDownloadLink({
  children,
  className = "",
}: DirectDownloadLinkProps) {
  const target = usePlatformTarget();
  const isFallback = target.artifactFile === null;

  return (
    <a
      href={target.downloadUrl}
      rel="noopener noreferrer"
      target={isFallback ? "_blank" : undefined}
      aria-label={`Download Brevox ${BREVOX_TAG} for ${target.shortLabel}`}
      title={target.shortLabel}
      className={className}
    >
      {children ?? target.downloadLabel}
    </a>
  );
}
