# Tanzib — video editor portfolio

Static portfolio site with a small CMS admin, deployed on Netlify.

## Layout

- `src/` — the source you edit
  - `content.json` — all site text, links, projects and reviews
  - `template.html` — page markup
  - `*.css`, `*.js` — styles and scripts (bundled in the order listed in `build.mjs`)
  - `assets/`, `fonts/` — images, icons, fonts
  - `admin/` — the CMS admin app (React)
- `functions-src/` — Netlify functions (admin API, content, media)
- `deploy/` — build output that Netlify publishes (`deploy/dist`, `deploy/functions`, `netlify.toml`)

## Preview

No install needed; serves the built `deploy/dist`:

```bash
node preview-server.mjs
```

Then open http://127.0.0.1:4321

## Build after editing `src/`

```bash
npm install
npm run build
```

## Admin

The admin at `/admin` needs the `ADMIN_PASSWORD` environment variable set in Netlify.

## Hosting on Cloudflare

The site is served as static assets on Cloudflare (`deploy/dist`, which includes a static `content.js` and `_headers`):

```bash
npm run build
wrangler deploy --assets deploy/dist --name tanzib-portfolio --compatibility-date 2026-12-01
```

The `/admin` CMS needs the Netlify functions, so on Cloudflare edit `src/content.json` and rebuild.

## Portfolio videos

Videos live in the `tanzib-videos` R2 bucket under `portfolio/<id>/`: `full.mp4` (1080p, H.264, faststart),
`preview.mp4` (4 s muted loop for hover) and `poster.webp` (cover). Each project in `src/content.json` points at them.
