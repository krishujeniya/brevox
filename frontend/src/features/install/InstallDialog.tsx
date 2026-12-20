"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { ArrowUpRight, X } from "lucide-react";
import { CopyButton } from "@/components/CopyButton";
import {
  INSTALL_TABS,
  VERSION_LABEL,
  type InstallTabId,
} from "@/lib/site-data";

type InstallDialogProps = {
  open: boolean;
  activeTab: InstallTabId;
  onTabChange: (tab: InstallTabId) => void;
  onClose: () => void;
};

export function InstallDialog({
  open,
  activeTab,
  onTabChange,
  onClose,
}: InstallDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      if (!dialog.open) {
        if (typeof dialog.showModal === "function") {
          dialog.showModal();
        } else {
          dialog.setAttribute("open", "");
        }
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  function handleKeyDown(event: React.KeyboardEvent<HTMLButtonElement>, index: number) {
    let nextIndex = index;
    if (event.key === "ArrowRight") {
      nextIndex = (index + 1) % INSTALL_TABS.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (index - 1 + INSTALL_TABS.length) % INSTALL_TABS.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = INSTALL_TABS.length - 1;
    } else {
      return;
    }
    event.preventDefault();
    const nextTab = INSTALL_TABS[nextIndex];
    onTabChange(nextTab.id);
    document.getElementById(`dialog-tab-${nextTab.id}`)?.focus();
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="install-dialog-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
      className="studio-dialog m-auto max-h-[90dvh] w-[min(640px,calc(100vw-24px))] overflow-y-auto rounded-[20px] border border-[var(--line-light)] bg-[var(--bg-light)] p-0 text-[var(--ink-dark)] shadow-2xl"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line-light)] bg-white px-4 py-4 sm:px-6 sm:py-5">
        <h2
          id="install-dialog-title"
          className="font-display text-base font-semibold tracking-[-0.02em] sm:text-lg"
        >
          Install Brevox {VERSION_LABEL}
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close install dialog"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[var(--line-light)] px-3 py-1.5 text-xs font-medium text-[var(--ink-muted-light)] transition-colors hover:border-[#050505] hover:text-[#050505] sm:px-3.5"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Close</span>
        </button>
      </div>

      <div
        role="tablist"
        aria-label="Install platforms"
        className="flex flex-wrap gap-1.5 border-b border-[var(--line-light)] bg-[var(--bg-light)] px-4 py-3 sm:px-6 sm:py-3.5"
      >
        {INSTALL_TABS.map((tab, idx) => {
          const selected = tab.id === activeTab;
          return (
            <button
              key={tab.id}
              id={`dialog-tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={`dialog-panel-${tab.id}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => onTabChange(tab.id)}
              onKeyDown={(e) => handleKeyDown(e, idx)}
              className={`whitespace-nowrap rounded-full border px-3.5 py-1.5 text-[13px] font-medium transition-colors ${
                selected
                  ? "border-[#050505] bg-[#050505] text-white"
                  : "border-transparent text-[var(--ink-muted-light)] hover:border-[var(--line-light)] hover:text-[#050505]"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <div className="px-4 pt-4 pb-5 sm:px-6 sm:pt-5 sm:pb-6">
        {INSTALL_TABS.map((tab) => {
          const selected = tab.id === activeTab;
          return (
            <div
              key={tab.id}
              id={`dialog-panel-${tab.id}`}
              role="tabpanel"
              aria-labelledby={`dialog-tab-${tab.id}`}
              hidden={!selected}
            >
              <div className="mb-3.5 flex min-w-0 items-center justify-between gap-2.5 rounded-xl bg-[#050505] px-3 py-3 text-[#f5f5f5] sm:gap-3 sm:px-4 sm:py-3.5">
                <code className="min-w-0 flex-1 overflow-x-auto whitespace-nowrap font-mono text-[11.5px] leading-relaxed sm:text-[12px]">
                  {tab.command}
                </code>
                <CopyButton text={tab.command} />
              </div>
              <p className="text-[13px] leading-relaxed text-[var(--ink-muted-light)]">
                {tab.note}
              </p>
              <div className="mt-3.5 flex flex-wrap gap-x-5 gap-y-2 text-[12.5px] font-medium">
                {tab.links.map((link) => {
                  const isExternal = link.href.startsWith("https://");
                  return isExternal ? (
                    <a
                      key={link.label}
                      href={link.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 underline underline-offset-4 transition-opacity hover:opacity-75"
                    >
                      <span>{link.label}</span>
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  ) : (
                    <Link
                      key={link.label}
                      href={link.href}
                      onClick={onClose}
                      className="inline-flex items-center gap-1 underline underline-offset-4 transition-opacity hover:opacity-75"
                    >
                      <span>{link.label}</span>
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </dialog>
  );
}
