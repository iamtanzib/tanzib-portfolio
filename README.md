# Tanzib, video editor portfolio

One Cloudflare Worker serves the whole site:

- **Pages** (`/`, `/work`) are rendered on the server from the published content, so Google and AI crawlers read every line without running JavaScript.
- **Videos and uploads** stream from the `tanzib-videos` R2 bucket at `/v/...` (seekable, cached at the edge once the site has its own domain).
- **Admin** at `/admin/`: upload videos, pick cover frames, reorder, edit every line of text, reviews, FAQ, SEO and design. Changes stay in a draft until you press Publish. Each publish keeps a restore point.
- **SEO files**: `/robots.txt`, `/sitemap.xml`, `/llms.txt` are generated from the published content.

## Layout

- `src/template.html`: page markup. Any element with `data-cms-text="key"` becomes editable in the admin automatically.
- `src/content.json`: the starting content (used until the first publish from the admin; after that the admin's copy in R2 is the live one).
- `src/render.mjs`: server render, structured data (JSON-LD) and llms.txt.
- `src/*.css`, `src/*.js`: styles and scripts, bundled in the order listed in `build.mjs`. `polish.*` is the newest layer.
- `src/admin/`: the admin app (React).
- `worker/`: the Worker (`index.mjs`) and the content schema (`schema.ts`). `worker/build/` is generated.
- `deploy/dist/`: generated static files.

## Run locally

```bash
npm install
npm run dev        # builds, then http://localhost:8787 (local, empty R2 bucket)
npm test           # checks the server render
```

Local admin password lives in `.dev.vars` (`ADMIN_PASSWORD=...`, not committed). Restart `wrangler dev` after a build: it doesn't reload the page template on its own.

## Deploy

```bash
wrangler secret put ADMIN_PASSWORD   # once: choose your admin password
npm run deploy
```

When you connect your own domain, add `"SITE_URL": "https://yourdomain.com"` to `vars` in `wrangler.jsonc` and deploy again. The `*.workers.dev` address then redirects to it, and canonical links, the sitemap and share previews use it.

## Video files

Each portfolio video lives in R2 under `portfolio/<id>/`: `hd.mp4` (1080p, about 4.5 Mbps), `sd.mp4` (720p, about 1.8 Mbps, used on phones and tablets), `loop.mp4` (4 s muted hover preview), `cover.webp`. Videos uploaded through the admin go to `media/` and play as uploaded, so export them at 1080p H.264 around 6–8 Mbps.

## Launch checklist (things only you can do)

1. **Own domain.** Buy one (for example `tanzib.studio` or `tanzibedits.com`) and add it in Cloudflare, then set `SITE_URL`. A real domain ranks far better than `workers.dev`, and it turns on edge caching for the videos.
2. **Google Search Console.** Add the domain, paste the verification code into Admin → Profile & SEO (or verify with DNS), submit `https://yourdomain.com/sitemap.xml`, and request indexing for the homepage. Leave the "generative AI" setting on Include so you can appear in AI Overviews.
3. **Bing Webmaster Tools.** Import from Search Console (one click) and submit the sitemap. Bing's index feeds Copilot and, by most accounts, ChatGPT search.
4. **Link your profiles both ways.** Put the site URL in the bio of Instagram, X, Facebook, LinkedIn, Upwork/Fiverr, YouTube and Behance, and add those profile links in Admin → Profile & SEO → Other profiles. Same name and same one-line description everywhere: that's how Google and AI tools learn that all of them are you.
5. **Get mentioned elsewhere.** AI answers about "video editor for coaches" lean on other sites: client websites that credit you, directory listings (Contra, Upwork, Behance), podcast show notes, a Google Business Profile if you want local results.
6. **Ask clients for reviews on public platforms** (Google Business Profile, Upwork, LinkedIn recommendations). Reviews on your own site help visitors, but search engines trust third-party ones more.
