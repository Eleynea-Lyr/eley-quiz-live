/**
 * Identité joueur persistée (filet anti-Safari).
 * Happy path inchangé : localStorage reste la source principale.
 * Cookie 1ʳᵉ partie + relecture Firebase (uid) = secours si le stockage a disparu.
 */

const LS_ID = "playerId";
const LS_NAME = "playerName";
const COOKIE_ID = "eley_pid";
const COOKIE_NAME = "eley_pname";
/** Durée cookie : 14 jours (largement assez pour une soirée + reprise) */
const COOKIE_MAX_AGE_SEC = 60 * 60 * 24 * 14;

function canUseStorage() {
  return typeof window !== "undefined";
}

function readCookie(name) {
  if (!canUseStorage()) return null;
  try {
    const parts = String(document.cookie || "").split(";");
    for (const part of parts) {
      const idx = part.indexOf("=");
      if (idx < 0) continue;
      const k = part.slice(0, idx).trim();
      if (k !== name) continue;
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  } catch {
    /* ignore */
  }
  return null;
}

function writeCookie(name, value) {
  if (!canUseStorage()) return;
  try {
    const secure =
      typeof window !== "undefined" && window.location?.protocol === "https:"
        ? "; Secure"
        : "";
    document.cookie =
      `${name}=${encodeURIComponent(value)}` +
      `; Max-Age=${COOKIE_MAX_AGE_SEC}` +
      `; Path=/` +
      `; SameSite=Lax` +
      secure;
  } catch {
    /* ignore */
  }
}

function clearCookie(name) {
  if (!canUseStorage()) return;
  try {
    const secure =
      typeof window !== "undefined" && window.location?.protocol === "https:"
        ? "; Secure"
        : "";
    document.cookie =
      `${name}=; Max-Age=0; Path=/; SameSite=Lax${secure}`;
  } catch {
    /* ignore */
  }
}

function lsGet(key) {
  if (!canUseStorage()) return null;
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function lsSet(key, value) {
  if (!canUseStorage()) return;
  try {
    localStorage.setItem(key, value);
  } catch {
    /* Safari privé / stockage bloqué */
  }
}

function lsRemove(key) {
  if (!canUseStorage()) return;
  try {
    localStorage.removeItem(key);
  } catch {
    /* ignore */
  }
}

/** Lit playerId / playerName (localStorage d'abord, cookie en secours). */
export function readPlayerIdentity() {
  let id =
    lsGet(LS_ID) ||
    lsGet("playerID") ||
    lsGet("player_id") ||
    readCookie(COOKIE_ID) ||
    null;
  let name = lsGet(LS_NAME) || readCookie(COOKIE_NAME) || null;

  if (id) id = String(id).trim() || null;
  if (name) name = String(name).trim() || null;

  // Réécrire dans les deux stores si on a récupéré depuis un seul
  if (id || name) {
    writePlayerIdentity(id, name);
  }

  return { playerId: id, playerName: name };
}

/** Écrit l'identité dans localStorage + cookie (best-effort). */
export function writePlayerIdentity(playerId, playerName) {
  if (playerId) {
    lsSet(LS_ID, String(playerId));
    writeCookie(COOKIE_ID, String(playerId));
  }
  if (typeof playerName === "string" && playerName.trim()) {
    lsSet(LS_NAME, playerName.trim());
    writeCookie(COOKIE_NAME, playerName.trim());
  }
}

/** Efface l'identité locale (localStorage + cookies). */
export function clearPlayerIdentity() {
  lsRemove(LS_ID);
  lsRemove("playerID");
  lsRemove("player_id");
  lsRemove(LS_NAME);
  clearCookie(COOKIE_ID);
  clearCookie(COOKIE_NAME);
}

/**
 * Demande un stockage persistant (Chrome/Android surtout).
 * Sur Safari l'API existe parfois mais le refus est fréquent — sans effet de bord.
 */
export function requestPersistentStorage() {
  if (!canUseStorage()) return;
  try {
    if (navigator.storage && typeof navigator.storage.persist === "function") {
      navigator.storage.persist().catch(() => {});
    }
  } catch {
    /* ignore */
  }
}
