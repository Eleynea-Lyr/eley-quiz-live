import { useCallback, useEffect, useMemo, useState } from "react";
import { BRAND, PAGE_TEXT, PAGE_TEXT_MUTED, FONT_FAMILY, btnSecondaryStyle } from "./brand-theme";

function isStandaloneDisplay() {
  if (typeof window === "undefined") return false;
  try {
    if (window.matchMedia?.("(display-mode: standalone)")?.matches) return true;
    if (window.navigator?.standalone === true) return true; // iOS ajouté à l'écran d'accueil
  } catch {
    /* ignore */
  }
  return false;
}

function getUa() {
  if (typeof navigator === "undefined") return "";
  return navigator.userAgent || "";
}

function isIosDevice() {
  const ua = getUa();
  return (
    /iPad|iPhone|iPod/.test(ua) ||
    (typeof navigator !== "undefined" &&
      navigator.platform === "MacIntel" &&
      navigator.maxTouchPoints > 1)
  );
}

function isAndroidDevice() {
  return /Android/i.test(getUa());
}

/** Safari « pur » (pas Chrome/Brave/Firefox/Edge sur iOS). */
export function isSafariBrowser() {
  const ua = getUa();
  if (!ua) return false;
  const other = /CriOS|FxiOS|EdgiOS|OPiOS|Chrome|Chromium|Android|Firefox|Edg\//.test(ua);
  if (other) return false;
  if (isIosDevice() && /Safari/.test(ua)) return true;
  if (/Safari/.test(ua) && !/Chrome|Chromium|Edg/.test(ua)) return true;
  return false;
}

function detectBrowserKind() {
  const ua = getUa();
  if (isSafariBrowser()) return "safari";
  if (/CriOS|Chrome|Chromium|Edg\/|EdgiOS|Brave/i.test(ua) || /Brave/i.test(ua)) {
    // Brave se présente souvent comme Chrome
    return "chromium";
  }
  if (/FxiOS|Firefox/i.test(ua)) return "firefox";
  if (/SamsungBrowser/i.test(ua)) return "samsung";
  if (/Opera|OPR|OPiOS/i.test(ua)) return "opera";
  return "other";
}

function helpForBrowser({ kind, ios, android }) {
  if (ios) {
    return {
      title: "Ajouter à l'écran d'accueil",
      lines: [
        "1. Ouvre le menu Partager (carré avec flèche).",
        "2. Choisis « Sur l'écran d'accueil ».",
        "3. Valide, puis lance l'icône — plus de barre du navigateur.",
      ],
    };
  }
  if (kind === "firefox") {
    return {
      title: "Sur Firefox",
      lines: [
        "Menu (⋮) → « Installer » ou « Ajouter à l'écran d'accueil ».",
        "Si tu ne vois pas l'option, réessaie dans quelques secondes ou ouvre la page en HTTPS.",
      ],
    };
  }
  if (kind === "samsung") {
    return {
      title: "Sur Samsung Internet",
      lines: [
        "Menu (⋮) → « Ajouter la page à » → « Écran d'accueil ».",
      ],
    };
  }
  if (android || kind === "chromium" || kind === "opera") {
    return {
      title: "Depuis le menu du navigateur",
      lines: [
        "Menu (⋮ ou ⋯) → « Installer l'application »",
        "ou « Ajouter à l'écran d'accueil » / « Installer l'app ».",
      ],
    };
  }
  return {
    title: "Pour installer",
    lines: [
      "Menu du navigateur → « Installer l'application »",
      "ou « Ajouter à l'écran d'accueil ».",
    ],
  };
}

const tipBoxStyle = {
  marginTop: 10,
  padding: "10px 12px",
  borderRadius: 10,
  border: "1px solid rgba(255, 251, 245, 0.22)",
  background: "rgba(0, 0, 0, 0.28)",
  color: PAGE_TEXT,
  fontSize: "var(--eley-text-caption)",
  lineHeight: 1.45,
  textAlign: "left",
};

/**
 * Bouton d'installation PWA — hors mode standalone uniquement.
 * - Chromium (Chrome/Brave/Edge…) : prompt natif dès que le navigateur le permet
 * - Autres (Firefox, Samsung, iOS Chrome…) : bouton + aide menu
 * - Safari : pas de faux bouton « magique » — message clair + option manuelle
 */
export default function InstallAppButton({ style = {}, compact = false }) {
  const [standalone, setStandalone] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [showHelp, setShowHelp] = useState(false);
  const [showSafariManual, setShowSafariManual] = useState(false);
  const [installedHint, setInstalledHint] = useState(false);
  const [kind, setKind] = useState("other");
  const [ios, setIos] = useState(false);
  const [android, setAndroid] = useState(false);
  const [safari, setSafari] = useState(false);

  useEffect(() => {
    setStandalone(isStandaloneDisplay());
    setKind(detectBrowserKind());
    setIos(isIosDevice());
    setAndroid(isAndroidDevice());
    setSafari(isSafariBrowser());

    const onBip = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener("beforeinstallprompt", onBip);

    const onInstalled = () => {
      setDeferredPrompt(null);
      setStandalone(true);
      setInstalledHint(true);
    };
    window.addEventListener("appinstalled", onInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", onBip);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const help = useMemo(
    () => helpForBrowser({ kind, ios, android }),
    [kind, ios, android]
  );

  const handleInstallClick = useCallback(async () => {
    if (deferredPrompt) {
      try {
        deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        setDeferredPrompt(null);
        if (choice?.outcome === "accepted") {
          setStandalone(true);
          setInstalledHint(true);
          return;
        }
      } catch {
        /* tombe sur l'aide menu */
      }
    }
    setShowHelp((v) => !v);
  }, [deferredPrompt]);

  if (standalone) {
    if (!installedHint) return null;
    return (
      <div
        style={{
          marginTop: compact ? 10 : 14,
          fontSize: "var(--eley-text-caption)",
          color: PAGE_TEXT_MUTED,
          fontFamily: FONT_FAMILY,
          textAlign: "center",
          ...style,
        }}
      >
        App installée — tu peux la rouvrir depuis l&apos;écran d&apos;accueil.
      </div>
    );
  }

  const wrapStyle = {
    marginTop: compact ? 10 : 14,
    width: "100%",
    textAlign: "center",
    fontFamily: FONT_FAMILY,
    ...style,
  };

  // ——— Safari : pas d'install auto possible ———
  if (safari) {
    return (
      <div style={wrapStyle}>
        <div style={tipBoxStyle}>
          <div style={{ fontWeight: 800, marginBottom: 6, color: BRAND.yellow }}>
            Installation auto impossible sur Safari
          </div>
          <div style={{ opacity: 0.92, marginBottom: 8 }}>
            Pour une soirée plus stable (et un vrai bouton d&apos;install), ouvre ce lien dans{" "}
            <strong style={{ color: "rgba(255,251,245,0.95)", fontWeight: 700 }}>Chrome</strong>
            ,{" "}
            <strong style={{ color: "rgba(255,251,245,0.95)", fontWeight: 700 }}>Brave</strong>
            , ou tout autre navigateur.
          </div>
          <button
            type="button"
            onClick={() => setShowSafariManual((v) => !v)}
            style={{
              ...btnSecondaryStyle,
              width: "100%",
              boxSizing: "border-box",
              padding: "7px 10px",
              fontSize: "var(--eley-text-caption)",
              fontWeight: 600,
              opacity: 0.95,
            }}
          >
            {showSafariManual
              ? "Masquer l'aide Safari"
              : "Rester sur Safari — comment ajouter l'app"}
          </button>
          {showSafariManual && (
            <div style={{ marginTop: 8, opacity: 0.92 }}>
              <div>1. Bouton Partager (carré avec flèche).</div>
              <div>2. « Sur l&apos;écran d&apos;accueil ».</div>
              <div>3. Valide, puis ouvre l&apos;icône pour jouer.</div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ——— Autres navigateurs : bouton d'install (prompt natif si dispo) ———
  const buttonLabel = deferredPrompt
    ? "Installer l'app sur le téléphone"
    : ios
      ? "Ajouter l'app à l'écran d'accueil"
      : "Installer l'app sur le téléphone";

  return (
    <div style={wrapStyle}>
      <button
        type="button"
        onClick={handleInstallClick}
        style={{
          ...btnSecondaryStyle,
          width: "100%",
          maxWidth: "100%",
          boxSizing: "border-box",
          padding: compact
            ? "8px 12px"
            : "var(--eley-btn-compact-y) var(--eley-btn-compact-x)",
          fontSize: "var(--eley-text-body-sm)",
          lineHeight: 1.3,
        }}
      >
        {buttonLabel}
      </button>

      <div
        style={{
          marginTop: 8,
          fontSize: "var(--eley-text-caption)",
          color: PAGE_TEXT_MUTED,
          lineHeight: 1.4,
        }}
      >
        Clique pour installer l&apos;app sur ton téléphone.
        {ios
          ? " Sur iPhone, évite Safari (préfère Chrome, Brave, ou tout autre navigateur) — ou ajoute-la via Partager → Écran d'accueil."
          : " Sur iPhone, évite Safari (préfère Chrome, Brave, ou tout autre navigateur)."}
      </div>

      {showHelp && (
        <div style={tipBoxStyle}>
          <div style={{ fontWeight: 700, marginBottom: 6, color: BRAND.yellow }}>
            {help.title}
          </div>
          {help.lines.map((line) => (
            <div key={line} style={{ opacity: 0.92 }}>
              {line}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
