import { PhoneCall } from "lucide-react";
import { cn } from "@/lib/utils";

interface Call112ButtonProps {
  label: string;
  className?: string;
  size?: "sm" | "md" | "lg";
}

export function Call112Button({
  label,
  className,
  size = "md",
}: Call112ButtonProps) {
  return (
    <a
      href="tel:112"
      aria-label={`${label} (112)`}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--urgency-critical)] touch-target",
        "bg-[#b91c1c] text-white hover:bg-[#991b1b] active:bg-[#7f1d1d]",
        size === "sm" && "px-3 py-2 text-sm min-h-[48px]",
        size === "md" && "px-4 py-2.5 text-base min-h-[48px]",
        size === "lg" && "px-6 py-3.5 text-lg min-h-[52px]",
        className
      )}
    >
      <PhoneCall className="h-5 w-5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </a>
  );
}
