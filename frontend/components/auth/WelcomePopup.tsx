"use client";

import { useEffect, useState } from "react";
import { Mail, MapPin, Phone, X } from "lucide-react";

// How long the popup stays on screen
const DURATION_MS = 3000;

// TODO: point this at the logo file the login header already uses
const LOGO_SRC = "/webdevineers.jpg";

const COMPANY = {
  name: "POCOMAT DEVINEERS",
  address: "Mahendrapool-9, Pokhara",
  phone: "9856068260",
  email: "devineers@pocomat.com",
};

const CONTRIBUTORS = ["Mamata Thapa", "Sneha Gurung", "Muna Gurung", "Aditya Karki"];

const initials = (name: string) =>
  name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

/**
 * Welcome popup for the login page.
 * Company details sit at the top of the card, the four contributors below.
 * Closes by itself after 3 seconds, or earlier with the X, Escape or a click outside.
 */
export function WelcomePopup() {
  const [open, setOpen] = useState(true);
  const [started, setStarted] = useState(false);

  // Auto-close after DURATION_MS
  useEffect(() => {
    const timer = setTimeout(() => setOpen(false), DURATION_MS);
    return () => clearTimeout(timer);
  }, []);

  // Start the progress bar one frame after the first paint so it animates
  useEffect(() => {
    const frame = requestAnimationFrame(() => setStarted(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  // Escape closes it
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
      onClick={() => setOpen(false)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="About Pocomat Devineers"
        onClick={(event) => event.stopPropagation()}
        className="relative w-full max-w-xl overflow-hidden rounded-3xl bg-card shadow-2xl"
      >
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="Close"
          className="absolute right-3 top-3 flex size-9 items-center justify-center rounded-full bg-white/20 text-white transition-colors hover:bg-white/30"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Top: logo, address, contact, email */}
        <div className="bg-primary px-6 py-6 text-primary-foreground">
          <div className="flex items-center gap-4">
            <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-white p-1.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={LOGO_SRC} alt="Pocomat logo" className="h-full w-full object-contain" />
            </div>
            <div className="min-w-0 pr-8">
              <h2 className="text-lg font-bold leading-tight sm:text-xl">{COMPANY.name}</h2>
              <p className="mt-1 flex items-center gap-1.5 text-sm text-primary-foreground/90">
                <MapPin className="h-4 w-4 shrink-0" />
                {COMPANY.address}
              </p>
            </div>
          </div>

          <div className="mt-4 flex flex-col gap-2 text-sm sm:flex-row sm:flex-wrap sm:gap-x-6">
            <span className="flex items-center gap-2">
              <Phone className="h-4 w-4 shrink-0" />
              {COMPANY.phone}
            </span>
            <span className="flex items-center gap-2 break-all">
              <Mail className="h-4 w-4 shrink-0" />
              {COMPANY.email}
            </span>
          </div>
        </div>

        {/* Contributors: four cards */}
        <div className="px-6 pb-6 pt-5">
          <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Contributors
          </h3>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {CONTRIBUTORS.map((name) => (
              <div
                key={name}
                className="flex flex-col items-center gap-2 rounded-2xl border bg-background p-3 text-center"
              >
                <div className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
                  {initials(name)}
                </div>
                <span className="text-sm font-medium leading-tight text-foreground">{name}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Shows how long is left */}
        <div className="h-1 w-full bg-muted">
          <div
            className="h-full bg-primary ease-linear motion-reduce:transition-none"
            style={{
              width: started ? "0%" : "100%",
              transition: `width ${DURATION_MS}ms linear`,
            }}
          />
        </div>
      </div>
    </div>
  );
}