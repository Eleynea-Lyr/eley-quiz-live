/**
 * Manifest PWA dynamique — injecte related_applications avec URL absolue
 * (requis pour navigator.getInstalledRelatedApps() sur Chrome Android).
 */
const BASE = {
  id: "/",
  name: "Quiz d'Eley",
  short_name: "Quiz d'Eley",
  description: "Quiz musical live d'Eley — rejoins la partie depuis ton téléphone.",
  lang: "fr",
  start_url: "/player",
  scope: "/",
  display: "standalone",
  orientation: "portrait",
  background_color: "#000000",
  theme_color: "#0d0525",
  icons: [
    {
      src: "/icons/icon-192.png",
      sizes: "192x192",
      type: "image/png",
      purpose: "any",
    },
    {
      src: "/icons/icon-512.png",
      sizes: "512x512",
      type: "image/png",
      purpose: "any",
    },
    {
      src: "/icons/icon-maskable-512.png",
      sizes: "512x512",
      type: "image/png",
      purpose: "maskable",
    },
  ],
};

export default function handler(req, res) {
  const host = req.headers["x-forwarded-host"] || req.headers.host || "localhost:3000";
  const proto = req.headers["x-forwarded-proto"] || (String(host).includes("localhost") ? "http" : "https");
  const origin = `${proto}://${host}`.replace(/\/$/, "");
  const manifestUrl = `${origin}/api/manifest`;

  const body = {
    ...BASE,
    id: `${origin}/`,
    start_url: `${origin}/player`,
    scope: `${origin}/`,
    related_applications: [
      {
        platform: "webapp",
        url: manifestUrl,
      },
    ],
    prefer_related_applications: false,
  };

  res.setHeader("Content-Type", "application/manifest+json; charset=utf-8");
  res.setHeader("Cache-Control", "public, max-age=300");
  res.status(200).json(body);
}
