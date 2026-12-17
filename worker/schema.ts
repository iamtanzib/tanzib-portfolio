import { z } from 'zod';
const text = (n = 400) => z.string().max(n);
// Media: uploaded files (/v/...), files shipped with the site (assets/...) or any HTTPS link.
const url = z.string().max(2000).refine(v => !v || (!/[<>"'\x00-\x20]/.test(v) && (/^(\/v\/|assets\/)/i.test(v) || (/^https:\/\//i.test(v) && URL.canParse(v)))), 'Use an HTTPS link or an uploaded file.');
const color = z.string().regex(/^#[0-9a-f]{6}$/i, 'Use a six-digit hex colour.');
const id = text(60).regex(/^[a-z0-9_-]+$/i, 'Use letters, numbers and dashes.');
export const contentSchema = z.object({
  name: text(80).min(1), email: text(160).optional(),
  facebookUrl: url, instagramUrl: url, xUrl: url, whatsappUrl: url, bookingUrl: url,
  categories: z.array(z.object({ id, label: text(40).min(1) })).min(1).max(12),
  projects: z.array(z.object({
    id, title: text(160), client: text(120).optional(), category: id, type: text(60), duration: text(20),
    videoUrl: url, videoSd: url.optional(), preview: url.optional(), poster: url, date: text(20).optional(), orientation: z.enum(['vertical', 'wide', '']).optional(), visible: z.boolean().optional()
  })).max(300).refine(a => new Set(a.map(x => x.id)).size === a.length, 'Project IDs must be unique.'),
  testimonials: z.array(z.object({ name: text(100).min(1), role: text(100).optional(), avatar: url.optional(), initials: text(5).optional(), platform: z.enum(['Instagram', 'WhatsApp', 'Slack', 'Email', 'Upwork', 'Fiverr', 'LinkedIn']), text: text(1200).min(1), color: z.enum(['violet', 'orange', 'green', 'blue', 'rose']).optional() })).max(100),
  faq: z.array(z.object({ question: text(300).min(1), answer: text(2000).min(1) })).max(40),
  stats: z.array(z.object({ value: z.number().min(0).max(1e6), decimals: z.number().int().min(0).max(2).optional(), suffix: text(4).optional(), label: text(40), stars: z.boolean().optional() })).max(4),
  seo: z.object({ title: text(120), description: text(320), image: url.optional(), favicon: url.optional(), url: text(200).optional(), googleVerification: text(100).regex(/^[\w-]*$/).optional(), bingVerification: text(100).regex(/^[\w-]*$/).optional() }),
  about: z.object({ jobTitle: text(80), location: text(80), bio: text(1500), skills: z.array(text(60)).max(30), alternateNames: z.array(text(60)).max(10).optional(), sameAs: z.array(url).max(10).optional() }),
  appearance: z.object({ accent: color, background: color, font: z.enum(['Manrope', 'DM Sans', 'Space Grotesk', 'Outfit']), roundness: z.enum(['soft', 'balanced', 'sharp']), spacing: z.enum(['comfortable', 'compact']), motion: z.boolean() }),
  pet: z.object({ enabled: z.boolean(), name: text(40), greeting: text(120).optional(), intro: text(400), autoHint: z.boolean(), hint: text(120) }),
  booking: z.object({ preload: z.boolean(), hours: text(100), timezone: z.string().max(80).refine(v => { try { new Intl.DateTimeFormat('en', { timeZone: v }); return true; } catch { return false; } }, 'Choose a valid time zone.'), location: text(80), duration: z.number().int().min(5).max(240) }),
  sections: z.record(z.boolean()), copy: z.record(text(2000)), labels: z.object({ call: text(40), whatsapp: text(40) }).optional(),
  updatedAt: z.string().optional()
}).refine(c => c.projects.every(p => c.categories.some(k => k.id === p.category)), 'Every project needs a tab that exists. Check the Tabs list.');
export type PortfolioContent = z.infer<typeof contentSchema>;
