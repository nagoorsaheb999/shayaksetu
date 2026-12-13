"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";

export interface MapMarker {
  id: string;
  lat: number;
  lng: number;
  label: string;
  detail?: string;
  tone?: "brand" | "critical" | "high" | "medium" | "low";
}

interface EmergencyMapProps {
  center: { lat: number; lng: number };
  markers: MapMarker[];
  heightClass?: string;
}

const TONE_COLOR: Record<NonNullable<MapMarker["tone"]>, string> = {
  brand: "#0f766e",
  critical: "#b91c1c",
  high: "#c2410c",
  medium: "#b45309",
  low: "#15803d",
};

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function EmergencyMap({
  center,
  markers,
  heightClass = "h-64",
}: EmergencyMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let isCancelled = false;
    let mapInstance: import("leaflet").Map | null = null;

    async function initMap() {
      if (!containerRef.current) return;
      const L = (await import("leaflet")).default;
      if (isCancelled || !containerRef.current) return;

      mapInstance = L.map(containerRef.current).setView(
        [center.lat, center.lng],
        13
      );

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap contributors",
        maxZoom: 19,
      }).addTo(mapInstance);

      for (const m of markers) {
        const color = TONE_COLOR[m.tone ?? "brand"];
        const circle = L.circleMarker([m.lat, m.lng], {
          radius: 8,
          color,
          fillColor: color,
          fillOpacity: 0.85,
          weight: 2,
        }).addTo(mapInstance);
        circle.bindPopup(
          `<strong>${escapeHtml(m.label)}</strong>${
            m.detail ? `<br/><span>${escapeHtml(m.detail)}</span>` : ""
          }`
        );
      }
    }

    void initMap();

    return () => {
      isCancelled = true;
      if (mapInstance) {
        mapInstance.remove();
      }
    };
  }, [center.lat, center.lng, markers]);

  return (
    <div
      ref={containerRef}
      aria-label="OpenStreetMap view"
      className={`w-full rounded-xl border border-[var(--border)] overflow-hidden z-0 ${heightClass}`}
    />
  );
}
