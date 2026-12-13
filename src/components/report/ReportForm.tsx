"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  Camera,
  MapPin,
  Mic,
  Send,
  Square,
  Trash2,
  AlertCircle,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { AnalysisLoader } from "./AnalysisLoader";
import {
  normalizeAudioExtension,
  pickSupportedAudioMime,
  type RecordedAudio,
} from "@/lib/media/audioRecorder";
import {
  compressImageFile,
  type CompressedImage,
} from "@/lib/media/compressImage";

const ReportFormSchema = z.object({
  text: z.string().max(4000),
  consentToSave: z.boolean(),
});

type ReportFormValues = z.infer<typeof ReportFormSchema>;

const DRAFT_STORAGE_KEY = "sahayak_draft_text";

interface ReportFormProps {
  initialText?: string;
}

export function ReportForm({ initialText = "" }: ReportFormProps) {
  const t = useTranslations("report");
  const tNav = useTranslations("nav");
  const router = useRouter();

  const [images, setImages] = useState<CompressedImage[]>([]);
  const [audio, setAudio] = useState<RecordedAudio | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [location, setLocation] = useState<{ lat: number; lng: number } | null>(
    null
  );
  const [locationError, setLocationError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const { register, handleSubmit, control, setValue } =
    useForm<ReportFormValues>({
      resolver: zodResolver(ReportFormSchema),
      defaultValues: {
        text: initialText,
        consentToSave: true,
      },
    });

  const textValue = useWatch({ control, name: "text" });

  // Restore draft only if no scenario prefill was passed
  useEffect(() => {
    if (initialText) {
      setValue("text", initialText);
      return;
    }
    const saved = localStorage.getItem(DRAFT_STORAGE_KEY);
    if (saved) {
      setValue("text", saved);
    }
  }, [initialText, setValue]);

  // Persist draft locally
  useEffect(() => {
    if (textValue) {
      localStorage.setItem(DRAFT_STORAGE_KEY, textValue);
    } else {
      localStorage.removeItem(DRAFT_STORAGE_KEY);
    }
  }, [textValue]);

  // Cleanup object URLs & recorder on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (recorderRef.current && recorderRef.current.state !== "inactive") {
        recorderRef.current.stop();
      }
    };
  }, []);

  async function addFiles(fileList: FileList | File[]) {
    setMediaError(null);
    const incoming = Array.from(fileList).filter((f) =>
      f.type.startsWith("image/")
    );
    const remainingSlots = 3 - images.length;
    if (remainingSlots <= 0) return;

    const next: CompressedImage[] = [];
    for (const file of incoming.slice(0, remainingSlots)) {
      try {
        const compressed = await compressImageFile(file);
        next.push(compressed);
      } catch {
        setMediaError("Could not process one of the selected images.");
      }
    }
    if (next.length > 0) {
      setImages((prev) => [...prev, ...next].slice(0, 3));
    }
  }

  function removeImage(index: number) {
    setImages((prev) => {
      const target = prev[index];
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((_, i) => i !== index);
    });
  }

  function handlePaste(e: React.ClipboardEvent) {
    const items = e.clipboardData?.files;
    if (items && items.length > 0) {
      const hasImage = Array.from(items).some((f) =>
        f.type.startsWith("image/")
      );
      if (hasImage) {
        e.preventDefault();
        void addFiles(items);
      }
    }
  }

  async function startRecording() {
    setMediaError(null);
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setMediaError(t("voiceUnsupported"));
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = pickSupportedAudioMime();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((tr) => tr.stop());
        if (timerRef.current) {
          clearInterval(timerRef.current);
          timerRef.current = null;
        }
        const finalMime = recorder.mimeType || mimeType || "audio/webm";
        const blob = new Blob(chunksRef.current, { type: finalMime });
        const ext = normalizeAudioExtension(finalMime);
        const file = new File([blob], `voice-note.${ext}`, { type: finalMime });
        setAudio({
          file,
          previewUrl: URL.createObjectURL(blob),
          durationSeconds: recordSeconds,
          mimeType: finalMime,
        });
        setIsRecording(false);
      };

      recorderRef.current = recorder;
      recorder.start(250);
      setIsRecording(true);
      setRecordSeconds(0);

      timerRef.current = setInterval(() => {
        setRecordSeconds((prev) => {
          if (prev + 1 >= 60) {
            recorder.stop();
            return 60;
          }
          return prev + 1;
        });
      }, 1000);
    } catch {
      setMediaError(t("micDenied"));
      setIsRecording(false);
    }
  }

  function stopRecording() {
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    }
  }

  function clearAudio() {
    if (audio) URL.revokeObjectURL(audio.previewUrl);
    setAudio(null);
    setRecordSeconds(0);
  }

  function requestLocation() {
    setLocationError(null);
    if (!navigator.geolocation) {
      setLocationError(t("locationDenied"));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocation({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        });
      },
      () => {
        setLocationError(t("locationDenied"));
      },
      { enableHighAccuracy: false, timeout: 8000 }
    );
  }

  async function onSubmit(values: ReportFormValues) {
    setSubmitError(null);
    if (!values.text.trim() && images.length === 0 && !audio) {
      setSubmitError(t("emptyError"));
      return;
    }

    setIsSubmitting(true);
    try {
      const formData = new FormData();
      formData.append("text", values.text.trim());
      formData.append("consentToSave", String(values.consentToSave));
      if (location) {
        formData.append("lat", String(location.lat));
        formData.append("lng", String(location.lng));
      }
      for (const img of images) {
        formData.append("images", img.file);
      }
      if (audio) {
        formData.append("audio", audio.file);
      }

      const res = await fetch("/api/analyze", {
        method: "POST",
        body: formData,
      });
      const json = (await res.json()) as {
        ok: boolean;
        data?: { reportId: string };
        error?: { message: string };
      };

      if (!res.ok || !json.ok || !json.data) {
        setSubmitError(
          json.error?.message || "Analysis failed. Please call 112 directly."
        );
        setIsSubmitting(false);
        return;
      }

      sessionStorage.setItem(
        `sahayak_report_${json.data.reportId}`,
        JSON.stringify(json.data)
      );
      localStorage.removeItem(DRAFT_STORAGE_KEY);
      router.push(`/r/${json.data.reportId}`);
    } catch {
      setSubmitError(
        "Network error while sending report. Please call 112 directly."
      );
      setIsSubmitting(false);
    }
  }

  if (isSubmitting) {
    return (
      <AnalysisLoader
        stage1={t("stage1")}
        stage2={t("stage2")}
        stage3={t("stage3")}
        stageNote={t("stageNote")}
        call112Label={tNav("call112")}
      />
    );
  }

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      onPaste={handlePaste}
      className="space-y-5"
    >
      {submitError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-[var(--urgency-critical-border)] bg-[var(--urgency-critical-bg)] p-4 text-sm font-medium text-[var(--urgency-critical)]"
        >
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{submitError}</span>
        </div>
      )}

      {/* Text description */}
      <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-5 shadow-xs space-y-2.5">
        <label
          htmlFor="emergency-text"
          className="block text-base font-semibold text-[var(--foreground)]"
        >
          {t("textLabel")}
        </label>
        <textarea
          id="emergency-text"
          rows={4}
          placeholder={t("textPlaceholder")}
          {...register("text")}
          className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3.5 text-base text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] focus:border-[var(--brand)] focus:outline-2 focus:outline-[var(--brand)]"
        />
      </div>

      {/* Image upload / drag-drop / paste */}
      <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-5 shadow-xs space-y-3">
        <label
          htmlFor="photo-upload"
          className="block text-base font-semibold text-[var(--foreground)]"
        >
          {t("imagesLabel")}
        </label>
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            if (e.dataTransfer.files) void addFiles(e.dataTransfer.files);
          }}
          className={`rounded-xl border-2 border-dashed p-4 transition-colors ${
            isDragging
              ? "border-[var(--brand)] bg-[var(--brand-soft)]/30"
              : "border-[var(--border)] bg-[var(--surface)]"
          }`}
        >
          <p className="text-sm text-[var(--muted-foreground)]">
            {t("imagesHint")}
          </p>
          <input
            id="photo-upload"
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files) void addFiles(e.target.files);
              e.target.value = "";
            }}
          />
          <button
            type="button"
            disabled={images.length >= 3}
            onClick={() => fileInputRef.current?.click()}
            className="mt-3 inline-flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] px-4 py-2.5 text-sm font-semibold text-[var(--foreground)] hover:bg-[var(--surface)] touch-target disabled:opacity-50"
          >
            <Camera className="h-4 w-4 text-[var(--brand)]" aria-hidden="true" />
            <span>{t("addPhotos")} ({images.length}/3)</span>
          </button>

          {images.length > 0 && (
            <div className="mt-4 grid grid-cols-3 gap-3">
              {images.map((img, i) => (
                <div
                  key={img.previewUrl}
                  className="relative overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)]"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={img.previewUrl}
                    alt={`Attachment ${i + 1}`}
                    className="h-24 w-full object-cover"
                  />
                  <div className="flex items-center justify-between px-2 py-1 text-xs text-[var(--muted-foreground)]">
                    <span>{Math.round(img.sizeBytes / 1024)}KB</span>
                    <button
                      type="button"
                      onClick={() => removeImage(i)}
                      aria-label={`${t("remove")} ${i + 1}`}
                      className="text-[var(--urgency-critical)] hover:underline font-medium"
                    >
                      {t("remove")}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Voice note recorder & Optional location */}
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-5 shadow-xs space-y-3">
          <span className="block text-base font-semibold text-[var(--foreground)]">
            {t("voiceLabel")}
          </span>
          <div className="space-y-3">
            {!audio && !isRecording && (
              <button
                type="button"
                onClick={startRecording}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-sm font-semibold text-[var(--foreground)] hover:border-[var(--brand)] touch-target"
              >
                <Mic className="h-4 w-4 text-[var(--brand)]" aria-hidden="true" />
                <span>{t("recordStart")}</span>
              </button>
            )}

            {isRecording && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-[var(--urgency-critical)]">
                  {t("recordingInProgress")} {recordSeconds}s / 60s
                </span>
                <button
                  type="button"
                  onClick={stopRecording}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#b91c1c] px-3.5 py-2 text-sm font-semibold text-white touch-target"
                >
                  <Square className="h-4 w-4" aria-hidden="true" />
                  <span>{t("recordStop")}</span>
                </button>
              </div>
            )}

            {audio && (
              <div className="space-y-2">
                <audio controls src={audio.previewUrl} className="w-full" />
                <button
                  type="button"
                  onClick={clearAudio}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs font-medium text-[var(--urgency-critical)] touch-target"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t("recordClear")}</span>
                </button>
              </div>
            )}

            {mediaError && (
              <p className="text-sm text-[var(--urgency-high)]">{mediaError}</p>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-5 shadow-xs space-y-3">
          <span className="block text-base font-semibold text-[var(--foreground)]">
            {t("locationLabel")}
          </span>
          <div className="space-y-2">
            <button
              type="button"
              onClick={requestLocation}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-sm font-semibold text-[var(--foreground)] hover:border-[var(--brand)] touch-target"
            >
              <MapPin className="h-4 w-4 text-[var(--brand)]" aria-hidden="true" />
              <span>{t("useLocation")}</span>
            </button>
            {location && (
              <p className="text-xs font-medium text-[var(--brand)]">
                {t("locationCaptured")} ({location.lat}, {location.lng})
              </p>
            )}
            {locationError && (
              <p className="text-xs text-[var(--muted-foreground)]">
                {locationError}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Consent checkbox */}
      <label className="flex items-start gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 cursor-pointer">
        <input
          type="checkbox"
          {...register("consentToSave")}
          className="mt-1 h-5 w-5 rounded border-[var(--border)] accent-[var(--brand)]"
        />
        <span className="text-sm text-[var(--foreground)]">
          {t("consentLabel")}
        </span>
      </label>

      <button
        type="submit"
        className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--brand)] px-6 py-4 text-lg font-semibold text-[var(--brand-foreground)] hover:bg-[var(--brand-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)] touch-target"
      >
        <Send className="h-5 w-5" aria-hidden="true" />
        <span>{t("submit")}</span>
      </button>
    </form>
  );
}
