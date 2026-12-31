"use client";

import { useEffect, useRef, useState } from "react";

const BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000/api/v1";
const GSI_SCRIPT_ID = "google-identity-services-script";
const GSI_SCRIPT_SRC = "https://accounts.google.com/gsi/client";

interface GoogleCredentialResponse {
  credential?: string;
}

interface GoogleAccountsId {
  initialize: (config: {
    client_id: string;
    callback: (response: GoogleCredentialResponse) => void;
    auto_select?: boolean;
    cancel_on_tap_outside?: boolean;
  }) => void;
  renderButton: (
    parent: HTMLElement,
    options: {
      type?: "standard" | "icon";
      theme?: "outline" | "filled_blue" | "filled_black";
      size?: "large" | "medium" | "small";
      text?: "signin_with" | "signup_with" | "continue_with" | "signin";
      shape?: "rectangular" | "pill" | "circle" | "square";
      logo_alignment?: "left" | "center";
      width?: number;
    },
  ) => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: GoogleAccountsId;
      };
    };
  }
}

interface GoogleSignInButtonProps {
  disabled?: boolean;
  onCredential: (credential: string) => void;
  onError?: (message: string) => void;
}

export function GoogleSignInButton({
  disabled = false,
  onCredential,
  onError,
}: GoogleSignInButtonProps) {
  const buttonContainerRef = useRef<HTMLDivElement | null>(null);
  const onCredentialRef = useRef(onCredential);
  const onErrorRef = useRef(onError);
  const [clientId, setClientId] = useState<string>(
    (process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? "").trim(),
  );
  const [ready, setReady] = useState(false);

  useEffect(() => {
    onCredentialRef.current = onCredential;
    onErrorRef.current = onError;
  }, [onCredential, onError]);

  // Fetch public Google OAuth Client ID from backend if not configured in frontend env
  useEffect(() => {
    if (clientId) return;
    let cancelled = false;

    async function loadConfig() {
      try {
        const res = await fetch(`${BASE_URL}/auth/google/config`);
        if (!res.ok) return;
        const data = (await res.json()) as { enabled?: boolean; client_id?: string };
        if (!cancelled && data.enabled && data.client_id) {
          setClientId(data.client_id.trim());
        }
      } catch {
        // Silently hide button if config cannot be loaded
      }
    }

    loadConfig();
    return () => {
      cancelled = true;
    };
  }, [clientId]);

  // Load Google Identity Services script and render the official button
  useEffect(() => {
    if (!clientId) return;
    let cancelled = false;

    const initializeButton = () => {
      if (cancelled) return;
      const gsi = window.google?.accounts?.id;
      const container = buttonContainerRef.current;
      if (!gsi || !container) return;

      gsi.initialize({
        client_id: clientId,
        callback: (response: GoogleCredentialResponse) => {
          if (response.credential) {
            onCredentialRef.current(response.credential);
          } else {
            onErrorRef.current?.("Google sign-in did not return a credential.");
          }
        },
        auto_select: false,
        cancel_on_tap_outside: true,
      });

      container.innerHTML = "";
      const width = Math.max(240, Math.min(400, Math.floor(container.clientWidth || 360)));
      gsi.renderButton(container, {
        type: "standard",
        theme: "outline",
        size: "large",
        text: "continue_with",
        shape: "rectangular",
        logo_alignment: "left",
        width,
      });
      setReady(true);
    };

    if (window.google?.accounts?.id) {
      initializeButton();
      return () => {
        cancelled = true;
      };
    }

    let script = document.getElementById(GSI_SCRIPT_ID) as HTMLScriptElement | null;
    if (!script) {
      script = document.createElement("script");
      script.id = GSI_SCRIPT_ID;
      script.src = GSI_SCRIPT_SRC;
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }

    const handleLoad = () => initializeButton();
    const handleError = () => {
      if (!cancelled) {
        onErrorRef.current?.("Could not load Google Sign-In. Check your internet connection.");
      }
    };

    script.addEventListener("load", handleLoad);
    script.addEventListener("error", handleError);

    return () => {
      cancelled = true;
      script?.removeEventListener("load", handleLoad);
      script?.removeEventListener("error", handleError);
    };
  }, [clientId]);

  if (!clientId) return null;

  return (
    <div className="space-y-3">
      <div className="relative flex items-center py-1">
        <div className="flex-grow border-t border-border" />
        <span className="mx-3 shrink-0 text-xs text-muted-foreground">or</span>
        <div className="flex-grow border-t border-border" />
      </div>

      <div
        className={
          disabled ? "pointer-events-none opacity-60 transition-opacity" : "transition-opacity"
        }
      >
        <div
          ref={buttonContainerRef}
          className="flex min-h-[44px] w-full items-center justify-center"
        />
        {!ready && (
          <p className="text-center text-xs text-muted-foreground">Loading Google Sign-In...</p>
        )}
      </div>
    </div>
  );
}
