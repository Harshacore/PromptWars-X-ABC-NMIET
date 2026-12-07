"use client";

import { Check, Copy, ExternalLink, QrCode } from "lucide-react";
import QRCode from "qrcode";
import { useEffect, useState } from "react";

interface QrCodeCardProps {
  code: string;
  compact?: boolean;
}

export function QrCodeCard({ code, compact = false }: QrCodeCardProps) {
  const [joinUrl, setJoinUrl] = useState<string>(`/join/${code}`);
  const [svgMarkup, setSvgMarkup] = useState<string>("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const origin =
      typeof window !== "undefined" ? window.location.origin : "https://pulseclass.local";
    const fullUrl = `${origin}/join/${code}`;
    setJoinUrl(fullUrl);

    let cancelled = false;
    QRCode.toString(fullUrl, {
      type: "svg",
      margin: 1,
      width: compact ? 132 : 184,
      color: {
        dark: "#0f172a",
        light: "#ffffff",
      },
    })
      .then((svg) => {
        if (!cancelled) setSvgMarkup(svg);
      })
      .catch(() => {
        if (!cancelled) setSvgMarkup("");
      });

    return () => {
      cancelled = true;
    };
  }, [code, compact]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(joinUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="glass-card rounded-2xl p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <QrCode className="h-4 w-4 text-cyan-400" aria-hidden="true" />
          <h3 className="text-sm font-bold text-[var(--text-primary)]">Anonymous Student Join</h3>
        </div>
        <span className="font-mono-code rounded-lg border border-indigo-400/40 bg-indigo-500/15 px-2.5 py-1 text-xs font-bold tracking-widest text-indigo-300">
          {code}
        </span>
      </div>

      <div className="mt-3 flex flex-col items-center gap-3 sm:flex-row">
        <div
          className="shrink-0 overflow-hidden rounded-xl border-2 border-white bg-white p-1.5 shadow-lg"
          aria-label={`QR Code to join room ${code}`}
        >
          {svgMarkup ? (
            <div
              className={compact ? "h-28 w-28" : "h-36 w-36"}
              dangerouslySetInnerHTML={{ __html: svgMarkup }}
            />
          ) : (
            <div className="flex h-36 w-36 items-center justify-center text-xs font-semibold text-slate-700">
              Room {code}
            </div>
          )}
        </div>

        <div className="flex w-full flex-col gap-2">
          <p className="text-xs text-[var(--text-secondary)]">
            Zero login needed. Students scan QR or enter code{" "}
            <strong className="font-mono-code text-[var(--text-primary)]">{code}</strong>.
          </p>

          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-600 px-3.5 py-2 text-xs font-bold text-white shadow-md transition hover:brightness-110"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4" aria-hidden="true" />
                <span>Join Link Copied!</span>
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" aria-hidden="true" />
                <span>Copy Join Link (Meet / Chat)</span>
              </>
            )}
          </button>

          <a
            href={`/join/${code}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-xs font-semibold text-[var(--text-secondary)] transition hover:border-cyan-400/50 hover:text-[var(--text-primary)]"
          >
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Open Student View</span>
          </a>

          <span className="sr-only" aria-live="polite">
            {copied ? "Student join link copied to clipboard." : ""}
          </span>
        </div>
      </div>
    </div>
  );
}
