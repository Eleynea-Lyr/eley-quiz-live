import { useCallback, useEffect, useMemo, useState } from "react";
import { BRAND, PAGE_TEXT, PAGE_TEXT_MUTED, FONT_FAMILY, btnSecondaryStyle } from "./brand-theme";

const INSTALLED_LS = "eley_pwa_installed";
const INSTALLED_COOKIE = "eley_pwa_installed";

function isStandaloneDisplay() {
  if (typeof window === "undefined") return false;
  try {
    if (window.matchMedia?.("(display-mode: standalone)")?.matches) return true;
    if (window.navigator?.standalone === true) return true;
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
    return "chromium";
  }
  if (/FxiOS|Firefox/i.test(ua)) return "firefox";
  if (/SamsungBrowser/i.test(ua)) return "samsung";
  if (/Opera|OPR|OPiOS/i.test(ua)) return "opera";
  return "other";
}

function readInstalledFlag() {
  if (typeof window === "undefined") return false;
  try {
    if (localStorage.getItem(INSTALLED_LS) === "1") return true;
  } catch {
    /* ignore */
  }
  try {
    return String(document.cookie || "").includes(`${INSTALLED_COOKIE}=1`);
  } catch {
    return false;
  }
}

function markInstalled() {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(INSTALLED_LS, "1");
  } catch {
    /* ignore */
  }
  try {
    const secure =
      window.location?.protocol === "https:" ? "; Secure" : "";
    document.cookie =
      `${INSTALLED_COOKIE}=1; Max-Age=${60 * 60 * 24 * 365}; Path=/; SameSite=Lax${secure}`;
  } catch {
    /* ignore */
  }
}

function clearInstalledFlag() {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(INSTALLED_LS);
  } catch {
    /* ignore */
  }
  try {
    const secure =
      window.location?.protocol === "https:" ? "; Secure" : "";
    document.cookie =
      `${INSTALLED_COOKIE}=; Max-Age=0; Path=/; SameSite=Lax${secure}`;
  } catch {
    /* ignore */
  }
}

function canProbeRelatedApps() {
  return (
    typeof navigator !== "undefined" &&
    typeof navigator.getInstalledRelatedApps === "function"
  );
}

/** @returns {'yes'|'no'|'unknown'} */
async function probeInstalledRelatedApps() {
  if (!canProbeRelatedApps()) return "unknown";
  try {
    const apps = await navigator.getInstalledRelatedApps();
    return Array.isArray(apps) && apps.length > 0 ? "yes" : "no";
  } catch {
    return "unknown";
  }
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

function AlreadyInstalledBox({ wrapStyle }) {
  return (
    <div style={wrapStyle}>
      <div style={tipBoxStyle}>
        <div style={{ fontWeight: 800, color: BRAND.yellow, marginBottom: 4 }}>
          Application installée.
        </div>
        <div style={{ opacity: 0.92 }}>
          Ouvre l&apos;icône sur l&apos;écran d&apos;accueil, puis ferme cet onglet.
        </div>
      </div>
    </div>
  );
}

/**
 * Bouton d'installation PWA — hors mode standalone uniquement.
 * Détecte aussi « déjà installée » quand on revient dans l'onglet navigateur.
 */
export default function InstallAppButton({ style = {}, compact = false }) {
  const [standalone, setStandalone] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [showHelp, setShowHelp] = useState(false);
  const [showSafariManual, setShowSafariManual] = useState(false);
  const [alreadyInstalled, setAlreadyInstalled] = useState(false);
  const [kind, setKind] = useState("other");
  const [ios, setIos] = useState(false);
  const [android, setAndroid] = useState(false);
  const [safari, setSafari] = useState(false);

  useEffect(() => {
    const stand = isStandaloneDisplay();
    setStandalone(stand);
    setKind(detectBrowserKind());
    setIos(isIosDevice());
    setAndroid(isAndroidDevice());
    setSafari(isSafariBrowser());

    // Ouverture depuis l'icône → mémoriser pour les prochaines visites navigateur
    if (stand) {
      markInstalled();
      setAlreadyInstalled(true);
    } else if (readInstalledFlag()) {
      // Hint provisoire — confirmé / invalidé juste après par l'API navigateur
      setAlreadyInstalled(true);
    }

    let cancelled = false;
    (async () => {
      const related = await probeInstalledRelatedApps();
      if (cancelled) return;
      if (related === "yes") {
        markInstalled();
        setAlreadyInstalled(true);
        return;
      }
      if (related === "no") {
        // Désinstallée (ou jamais installée) → un simple refresh suffit
        clearInstalledFlag();
        setAlreadyInstalled(false);
      }
      // 'unknown' : on garde le hint localStorage si présent
    })();

    const onBip = (e) => {
      e.preventDefault();
      // Le navigateur propose l'install → l'app n'est plus installée
      clearInstalledFlag();
      setDeferredPrompt(e);
      setAlreadyInstalled(false);
      setShowHelp(false);
    };
    window.addEventListener("beforeinstallprompt", onBip);

    const onInstalled = () => {
      markInstalled();
      setDeferredPrompt(null);
      setAlreadyInstalled(true);
      setShowHelp(false);
    };
    window.addEventListener("appinstalled", onInstalled);

    return () => {
      cancelled = true;
      window.removeEventListener("beforeinstallprompt", onBip);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const help = useMemo(
    () => helpForBrowser({ kind, ios, android }),
    [kind, ios, android]
  );

  const wrapStyle = {
    marginTop: compact ? 10 : 14,
    width: "100%",
    textAlign: "center",
    fontFamily: FONT_FAMILY,
    ...style,
  };

  const handleInstallClick = useCallback(async () => {
    // 1) Prompt natif en priorité (ex. après désinstall + refresh)
    if (deferredPrompt) {
      try {
        deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        setDeferredPrompt(null);
        if (choice?.outcome === "accepted") {
          markInstalled();
          setAlreadyInstalled(true);
          setShowHelp(false);
          return;
        }
        // Refus → on peut encore proposer l'aide menu
      } catch {
        /* tombe sur l'aide menu */
      }
    }

    // 2) Sonde navigateur (fiable au refresh sur Chrome Android)
    const related = await probeInstalledRelatedApps();
    if (related === "yes") {
      markInstalled();
      setAlreadyInstalled(true);
      setShowHelp(false);
      return;
    }
    if (related === "no") {
      clearInstalledFlag();
      setAlreadyInstalled(false);
    }

    // 3) Sans API de sonde : fallback flag local uniquement
    if (related === "unknown" && readInstalledFlag() && !deferredPrompt) {
      setAlreadyInstalled(true);
      setShowHelp(false);
      return;
    }

    setShowHelp((v) => !v);
  }, [deferredPrompt]);

  // Dans l'app standalone : rien (ou rien d'utile) — le bouton doit disparaître
  if (standalone) {
    return null;
  }

  // Déjà installée, mais on est dans l'onglet navigateur
  if (alreadyInstalled && !deferredPrompt) {
    return <AlreadyInstalledBox wrapStyle={wrapStyle} />;
  }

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
          lineHeight: 1.45,
          textAlign: "left",
        }}
      >
        <div>
          Pour une meilleure expérience, je te conseille
          <br />
          d&apos;installer l&apos;application sur ton téléphone.
        </div>
        <div style={{ marginTop: 6 }}>
          Sur iPhone, évite Safari
          <br />
          (préfère Chrome, Brave, ou tout autre navigateur).
        </div>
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
