"use client";

import { useState } from "react";
import Image from "next/image";
import { Mail, Phone } from "lucide-react";
import { BRAND } from "@/lib/brand";

export function BrandLogo() {
  const [failed, setFailed] = useState(false); // shows "PD" if the logo file is missing

  return (
    <div className="flex min-w-0 items-center gap-3">
      <div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white">
        {failed ? (
          <span className="text-sm font-bold text-primary" aria-hidden>
            PD
          </span>
        ) : (
          <Image
            src={BRAND.logoSrc}
            alt=""
            width={32}
            height={32}
            className="object-contain"
            onError={() => setFailed(true)}
          />
        )}
      </div>
      <div className="min-w-0 leading-tight">
        <p className="truncate text-sm font-semibold tracking-wide">{BRAND.name}</p>
        {BRAND.address && (
          <p className="hidden max-w-[16rem] truncate text-[11px] opacity-80 sm:block xl:max-w-md">
            {BRAND.address}
          </p>
        )}
      </div>
    </div>
  );
}

const LINK =
  "inline-flex items-center gap-2 rounded-md px-2 py-1.5 text-sm transition-colors hover:bg-primary-foreground/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-foreground";

export function BrandContact({
  className = "",
  showText = false,
}: {
  className?: string;
  /** true: always show the number and email text; false: only from the xl breakpoint */
  showText?: boolean;
}) {
  const textClass = showText ? "inline" : "hidden xl:inline";

  return (
    <div className={`items-center gap-1 ${className}`}>
      <a href={`tel:${BRAND.phone}`} className={LINK} aria-label={`Call ${BRAND.phone}`}>
        <Phone className="size-4" aria-hidden />
        <span className={textClass}>{BRAND.phone}</span>
      </a>
      <a href={`mailto:${BRAND.email}`} className={LINK} aria-label={`Email ${BRAND.email}`}>
        <Mail className="size-4" aria-hidden />
        <span className={textClass}>{BRAND.email}</span>
      </a>
    </div>
  );
}