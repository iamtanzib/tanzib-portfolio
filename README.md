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
