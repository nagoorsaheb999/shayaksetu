"use client";

import { Loader2, MapPin } from "lucide-react";
import { useState } from "react";
import { EmergencyMap, type MapMarker } from "@/components/shared/EmergencyMap";
import type { AppLocale } from "@/i18n/request";
import type { NearbyPlace } from "@/lib/geo/overpass";
import type { ResourceRecord } from "@/lib/validation/schemas";

interface NearbySectionProps {
  initialLocation: { lat: number; lng: number } | null;
  locale: AppLocale;
}

export function NearbySection({ initialLocation, locale }: NearbySectionProps) {
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(
    initialLocation
  );
  const [places, setPlaces] = useState<NearbyPlace[]>([]);
  const [verifiedNgos, setVerifiedNgos] = useState<ResourceRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loadedOnce, setLoadedOnce] = useState(false);

  async function loadNearby(lat: number, lng: number) {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/nearby?lat=${lat}&lng=${lng}`);
      const json = (await res.json()) as {
        ok: boolean;
        data?: {
          places: NearbyPlace[];
          unavailable: boolean;
          verifiedFoodAndNgos: ResourceRecord[];
        };
      };
      if (res.ok && json.ok && json.data) {
        setPlaces(json.data.places);
        setVerifiedNgos(json.data.verifiedFoodAndNgos);
        if (json.data.unavailable) {
          setErrorMsg(
            locale === "hi"
              ? "OpenStreetMap सेवा अभी उपलब्ध नहीं है। आपात स्थिति में 112 पर कॉल करें।"
              : "OpenStreetMap Overpass service is temporarily unavailable. Call 112 in an emergency."
          );
        }
      }
      setLoadedOnce(true);
    } catch {
      setErrorMsg(
        locale === "hi"
          ? "नज़दीकी स्थान लोड नहीं हो सके।"
          : "Could not load nearby places."
      );
    } finally {
      setLoading(false);
    }
  }

  function handleFindNearby() {
    if (coords) {
      void loadNearby(coords.lat, coords.lng);
      return;
    }
    if (!navigator.geolocation) {
      setErrorMsg(
        locale === "hi"
          ? "ब्राउज़र में लोकेशन उपलब्ध नहीं है।"
          : "Geolocation is not available in this browser."
      );
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const next = {
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        };
        setCoords(next);
        void loadNearby(next.lat, next.lng);
      },
      () => {
        setErrorMsg(
          locale === "hi"
            ? "लोकेशन की अनुमति नहीं मिली। आप अभी भी 112 पर कॉल कर सकते हैं।"
            : "Location permission denied. You can still call 112 directly."
        );
      },
      { timeout: 8000 }
    );
  }

  const markers: MapMarker[] = [
    ...(coords
      ? [
          {
            id: "report-origin",
            lat: coords.lat,
            lng: coords.lng,
            label: locale === "hi" ? "रिपोर्ट स्थान" : "Reported location",
            tone: "critical" as const,
          },
        ]
      : []),
    ...places.map((p) => ({
      id: p.id,
      lat: p.lat,
      lng: p.lng,
      label: p.name,
      detail: `${p.category.replace("_", " ")} • ${p.distanceMeters}m (${p.sourceLabel})`,
      tone: "brand" as const,
    })),
  ];

  return (
    <section
      aria-labelledby="nearby-heading"
      className="no-print rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-5 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2
          id="nearby-heading"
          className="text-base font-bold text-[var(--foreground)]"
        >
          {locale === "hi"
            ? "नज़दीकी अस्पताल, पुलिस और आश्रय"
            : "Nearby Hospitals, Police & Shelters"}
        </h2>
        <span className="text-xs font-medium text-[var(--muted-foreground)]">
          From OpenStreetMap, not verified
        </span>
      </div>

      <button
        type="button"
        onClick={handleFindNearby}
        disabled={loading}
        className="inline-flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-sm font-semibold text-[var(--foreground)] hover:bg-[var(--surface-elevated)] touch-target disabled:opacity-60"
      >
        {loading ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        ) : (
          <MapPin className="h-4 w-4 text-[var(--brand)]" aria-hidden="true" />
        )}
        <span>
          {coords
            ? locale === "hi"
              ? "नज़दीकी स्थान दिखाएं"
              : "Load nearby places on map"
            : locale === "hi"
              ? "मेरा स्थान उपयोग करके नज़दीकी मदद देखें"
              : "Use my location to find nearby places"}
        </span>
      </button>

      {errorMsg && (
        <p className="text-sm text-[var(--muted-foreground)]">{errorMsg}</p>
      )}

      {coords && loadedOnce && (
        <EmergencyMap center={coords} markers={markers} heightClass="h-56" />
      )}

      {places.length > 0 && (
        <ul className="space-y-2 text-sm">
          {places.slice(0, 6).map((p) => (
            <li
              key={p.id}
              className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2"
            >
              <div>
                <p className="font-medium text-[var(--foreground)]">{p.name}</p>
                <p className="text-xs text-[var(--muted-foreground)]">
                  {p.category.replace("_", " ")} • {p.sourceLabel}
                </p>
              </div>
              <span className="text-xs font-semibold text-[var(--brand)] shrink-0">
                {(p.distanceMeters / 1000).toFixed(1)} km
              </span>
            </li>
          ))}
        </ul>
      )}

      {loadedOnce && (
        <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3 text-xs text-[var(--muted-foreground)]">
          {verifiedNgos.length > 0 ? (
            <p>
              Verified NGOs/Food support:{" "}
              {verifiedNgos.map((n) => `${n.name} (${n.phone})`).join(", ")}
            </p>
          ) : (
            <p>
              {locale === "hi"
                ? "इस क्षेत्र के लिए कोई सत्यापित NGO या भोजन सहायता रिकॉर्ड नहीं है। आपात स्थिति में 112 पर कॉल करें।"
                : "No verified NGO or food support records exist for this area. Call 112 for official assistance."}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
