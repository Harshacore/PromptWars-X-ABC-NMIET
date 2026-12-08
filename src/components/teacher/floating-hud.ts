import type { TeacherPublicState } from "@/lib/types";

interface DocumentPiPWindow extends Window {
  documentPictureInPicture?: {
    requestWindow: (options?: { width?: number; height?: number }) => Promise<Window>;
  };
}

/**
 * Plays a gentle two-note chime via the Web Audio API when Group Alert activates.
 */
export function playAlertTone(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(587.33, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(783.99, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.36);
  } catch {
    // Ignore audio restrictions if user has not interacted yet.
  }
}

/**
 * Updates the DOM of a Document Picture-in-Picture or popup mini HUD window
 * safely using DOM node creation (never innerHTML with untrusted text).
 */
export function syncFloatingWindowDom(win: Window, state: TeacherPublicState): boolean {
  try {
    if (win.closed) return false;
    const doc = win.document;
    const topic = state.topics[state.currentTopicIndex];
    const shield = state.privacyShield;

    const palette =
      shield.statusLevel === "group_alert"
        ? { bg: "#3b0a1a", badge: "#fb7185" }
        : shield.statusLevel === "watch"
          ? { bg: "#362306", badge: "#fbbf24" }
          : { bg: "#081b26", badge: "#2dd4bf" };

    doc.body.style.margin = "0";
    doc.body.style.padding = "14px";
    doc.body.style.fontFamily = "system-ui, -apple-system, sans-serif";
    doc.body.style.background = palette.bg;
    doc.body.style.color = "#f8fafc";
    doc.body.innerHTML = "";

    const wrapper = doc.createElement("div");
    wrapper.style.display = "flex";
    wrapper.style.flexDirection = "column";
    wrapper.style.gap = "10px";

    const topRow = doc.createElement("div");
    topRow.style.display = "flex";
    topRow.style.justifyContent = "space-between";
    topRow.style.alignItems = "center";

    const title = doc.createElement("strong");
    title.style.fontSize = "13px";
    title.textContent = `PulseClass+ • ${state.subject} (${state.code})`;

    const strength = doc.createElement("span");
    strength.style.fontSize = "12px";
    strength.style.fontWeight = "700";
    strength.style.color = "#38bdf8";
    strength.textContent = `${state.totalJoined} Joined Live`;

    topRow.append(title, strength);

    const topicEl = doc.createElement("div");
    topicEl.style.fontSize = "12px";
    topicEl.style.color = "#cbd5e1";
    topicEl.textContent = `Topic ${state.currentTopicIndex + 1} of ${state.topics.length}: ${topic?.title ?? ""}`;

    const statusBox = doc.createElement("div");
    statusBox.style.padding = "10px 12px";
    statusBox.style.borderRadius = "12px";
    statusBox.style.border = `1px solid ${palette.badge}`;
    statusBox.style.background = "rgba(15, 23, 42, 0.7)";
    statusBox.style.fontSize = "13px";
    statusBox.style.fontWeight = "700";
    statusBox.style.color = palette.badge;
    statusBox.textContent = state.autoPauseNudgeActive
      ? `${shield.headline} • Consider a 30-second pause`
      : shield.headline;

    wrapper.append(topRow, topicEl, statusBox);
    doc.body.append(wrapper);
    return true;
  } catch {
    return false;
  }
}

/**
 * Opens a compact floating HUD window using Document Picture-in-Picture when supported
 * or a slim browser popup fallback.
 */
export async function openPopOutFloatingHud(code: string): Promise<Window | null> {
  const pipApi = (window as DocumentPiPWindow).documentPictureInPicture;
  if (pipApi && typeof pipApi.requestWindow === "function") {
    const win = await pipApi.requestWindow({ width: 430, height: 190 });
    win.document.title = `PulseClass+ HUD (${code})`;
    return win;
  }
  const popup = window.open("", "pulseclass-mini-hud", "popup,width=430,height=200");
  if (popup) {
    popup.document.title = `PulseClass+ HUD (${code})`;
  }
  return popup;
}
