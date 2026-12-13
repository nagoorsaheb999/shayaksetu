"use client";

import { WifiOff } from "lucide-react";
import { useSyncExternalStore } from "react";

interface OfflineBannerProps {
  message: string;
}

function subscribe(callback: () => void) {
  window.addEventListener("offline", callback);
  window.addEventListener("online", callback);
  return () => {
    window.removeEventListener("offline", callback);
    window.removeEventListener("online", callback);
  };
}

function getSnapshot() {
  return !navigator.onLine;
}

function getServerSnapshot() {
  return false;
}

export function OfflineBanner({ message }: OfflineBannerProps) {
  const isOffline = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot
  );

  if (!isOffline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="no-print border-b border-[var(--urgency-high-border)] bg-[var(--urgency-high-bg)] px-4 py-2 text-sm font-medium text-[var(--urgency-high)]"
    >
      <div className="mx-auto flex max-w-6xl items-center gap-2">
        <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{message}</span>
      </div>
    </div>
  );
}
