"use client";

import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
} from "react";
import type { InstallTabId } from "@/lib/site-data";
import { InstallDialog } from "./InstallDialog";

type InstallContextValue = {
  openInstall: (tab?: InstallTabId) => void;
};

const InstallContext = createContext<InstallContextValue | null>(null);

function detectOsTab(): InstallTabId {
  if (typeof navigator === "undefined") return "unix";
  const ua = navigator.userAgent.toLowerCase();
  if (ua.includes("win")) return "windows";
  return "unix";
}

export function InstallProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<InstallTabId>("unix");
  const triggerRef = useRef<HTMLElement | null>(null);

  const openInstall = useCallback((tab?: InstallTabId) => {
    triggerRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    setActiveTab(tab ?? detectOsTab());
    setOpen(true);
  }, []);

  const handleClose = useCallback(() => {
    setOpen(false);
    const trigger = triggerRef.current;
    if (trigger && trigger.isConnected) {
      requestAnimationFrame(() => trigger.focus());
    }
  }, []);

  return (
    <InstallContext.Provider value={{ openInstall }}>
      {children}
      <InstallDialog
        open={open}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        onClose={handleClose}
      />
    </InstallContext.Provider>
  );
}

export function useInstallDialog(): InstallContextValue {
  const ctx = useContext(InstallContext);
  if (!ctx) {
    throw new Error("useInstallDialog must be used inside InstallProvider");
  }
  return ctx;
}
