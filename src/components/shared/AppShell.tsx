import Link from "next/link";
import { AlertTriangle, FilePlus2, ShieldAlert } from "lucide-react";
import { Call112Button } from "./Call112Button";
import { LanguageToggle } from "./LanguageToggle";
import { NavLinks } from "./NavLinks";
import { OfflineBanner } from "./OfflineBanner";
import { PwaRegister } from "./PwaRegister";
import { ThemeToggle } from "./ThemeToggle";

import type { AppLocale } from "@/i18n/request";

interface AppShellProps {
  locale: AppLocale;
  messages: {
    brandName: string;
    disclaimer: string;
    navHome: string;
    navReport: string;
    navAbout: string;
    navDashboard: string;
    call112: string;
    language: string;
    switchLanguageLabel: string;
    toggleTheme: string;
    offlineBanner: string;
  };
  children: React.ReactNode;
}

export function AppShell({ locale, messages, children }: AppShellProps) {
  return (
    <div className="flex min-h-screen flex-col bg-[var(--background)] text-[var(--foreground)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100] rounded-lg bg-[var(--brand)] px-4 py-2 text-sm font-semibold text-[var(--brand-foreground)]"
      >
        Skip to main content
      </a>
      {/* Persistent safety disclaimer bar */}
      <div className="no-print border-b border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-xs sm:text-sm text-[var(--muted-foreground)]">
        <div className="mx-auto flex max-w-6xl items-center gap-2">
          <AlertTriangle
            className="h-4 w-4 shrink-0 text-[var(--brand)]"
            aria-hidden="true"
          />
          <span>{messages.disclaimer}</span>
        </div>
      </div>

      <OfflineBanner message={messages.offlineBanner} />
      <PwaRegister />

      {/* Header (desktop full nav, mobile compact bar) */}
      <header className="no-print sticky top-0 z-40 border-b border-[var(--border)] bg-[var(--background)]/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5">
          <Link
            href="/"
            className="flex items-center gap-2.5 font-bold text-lg tracking-tight text-[var(--foreground)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)]"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--brand)] text-[var(--brand-foreground)]">
              <ShieldAlert className="h-5 w-5" aria-hidden="true" />
            </span>
            <span>{messages.brandName}</span>
          </Link>

          {/* Desktop Navigation */}
          <NavLinks
            items={[
              { href: "/", label: messages.navHome },
              { href: "/report", label: messages.navReport },
              { href: "/about", label: messages.navAbout },
              { href: "/dashboard", label: messages.navDashboard, subtle: true },
            ]}
          />

          {/* Actions */}
          <div className="flex items-center gap-2">
            <div className="hidden md:block">
              <LanguageToggle
                currentLocale={locale}
                ariaLabel={messages.switchLanguageLabel}
              />
            </div>
            <ThemeToggle ariaLabel={messages.toggleTheme} />
            <div className="hidden sm:block">
              <Call112Button label={messages.call112} size="sm" />
            </div>
          </div>
        </div>
      </header>

      {/* Main content (with bottom padding on mobile for sticky bar) */}
      <main
        id="main-content"
        className="mx-auto w-full max-w-6xl flex-1 px-4 sm:px-6 py-6 sm:py-8 pb-24 md:pb-12"
      >
        {children}
      </main>

      {/* Mobile Sticky Bottom Bar */}
      <nav
        aria-label="Mobile quick actions"
        className="no-print fixed inset-x-0 bottom-0 z-50 border-t border-[var(--border)] bg-[var(--background)]/95 backdrop-blur-xs px-3 py-2 md:hidden"
      >
        <div className="mx-auto grid max-w-md grid-cols-3 gap-2">
          <Call112Button label={messages.call112} size="sm" className="w-full" />
          <Link
            href="/report"
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[var(--brand)] px-3 py-2 text-sm font-semibold text-[var(--brand-foreground)] hover:bg-[var(--brand-hover)] touch-target"
          >
            <FilePlus2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{messages.navReport}</span>
          </Link>
          <LanguageToggle
            currentLocale={locale}
            ariaLabel={messages.switchLanguageLabel}
            className="w-full"
          />
        </div>
      </nav>
    </div>
  );
}
