"use client";

import { useEffect, useRef, useState } from "react";

interface UseSessionStreamOptions {
  code: string;
  onMessage: (rawData: string) => void;
}

interface UseSessionStreamResult {
  sseConnected: boolean;
  wakingServer: boolean;
}

/**
 * Subscribes to a classroom Server-Sent Events (SSE) stream and probes `/api/health`
 * when the connection is waking up or temporarily interrupted.
 */
export function useSessionStream({
  code,
  onMessage,
}: UseSessionStreamOptions): UseSessionStreamResult {
  const [sseConnected, setSseConnected] = useState(false);
  const [wakingServer, setWakingServer] = useState(false);
  const onMessageRef = useRef(onMessage);

  useEffect(() => {
    onMessageRef.current = onMessage;
  }, [onMessage]);

  useEffect(() => {
    let active = true;
    const wakeTimer = window.setTimeout(() => {
      if (active) setWakingServer(true);
    }, 900);

    const es = new EventSource(`/api/sessions/${code}/stream`);

    es.onopen = () => {
      window.clearTimeout(wakeTimer);
      setSseConnected(true);
      setWakingServer(false);
    };

    es.onmessage = (event) => {
      window.clearTimeout(wakeTimer);
      setSseConnected(true);
      setWakingServer(false);
      onMessageRef.current(event.data);
    };

    es.onerror = () => {
      setSseConnected(false);
      setWakingServer(true);
      fetch("/api/health", { cache: "no-store" })
        .then((res) => {
          if (active && res.ok) setWakingServer(false);
        })
        .catch(() => {
          // Server still waking up.
        });
    };

    return () => {
      active = false;
      window.clearTimeout(wakeTimer);
      es.close();
    };
  }, [code]);

  return { sseConnected, wakingServer };
}
