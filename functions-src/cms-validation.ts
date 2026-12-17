import { z } from 'zod';
const text=(n=400)=>z.string().max(n);
const url=z.string().max(2000).refine(v=>!v || (!/[<>"'\x00-\x20]/.test(v) && (/^(\/media\/|assets\/)/i.test(v) || (/^https?:\/\//i.test(v)&&URL.canParse(v)))),'Use an HTTPS link or uploaded media.');
const color=z.string().regex(/^#[0-9a-f]{6}$/i,'Use a six-digit hex color.');
const price=z.number().min(0).max(1000000);
export const contentSchema=z.object({
 name:text(80).min(1),email:text(160),intro:text(2000),facebookUrl:url,instagramUrl:url,xUrl:url,whatsappUrl:url,bookingUrl:url,showreelUrl:url,showreelPoster:url,galleryTitle:text(300),
 projects:z.array(z.object({id:text(80).regex(/^[a-zA-Z0-9_-]+$/),title:text(160),category:z.enum(['short','long','podcast','motion','graphics']),client:text(120).optional(),type:text(120),duration:text(40),scene:z.enum(['editorial','kinetic','caption','product']),color:z.enum(['violet','orange','green','blue','rose']),videoUrl:url,preview:url.optional(),poster:url,visible:z.boolean().optional()})).max(200).refine(a=>new Set(a.map(x=>x.id)).size===a.length,'Project IDs must be unique.'),
 testimonials:z.array(z.object({name:text(100),role:text(100).optional(),avatar:url.optional(),initials:text(5),platform:z.enum(['Instagram','WhatsApp','Discord','Slack']),text:text(2000),time:text(80),color:z.enum(['violet','orange','green','blue','rose'])})).max(200),
 faq:z.array(z.object({question:text(300),answer:text(3000)})).max(100),
 pricing:z.object({short:price,long:price,thumbnail:price,currency:z.enum(['USD','BDT','EUR','GBP']),tiers:z.array(z.object({name:text(60),rate:price})).min(1).max(8)}),
 seo:z.object({title:text(160),description:text(500),image:url,favicon:url.optional()}),
 appearance:z.object({accent:color,background:color,font:z.enum(['Manrope','DM Sans','Space Grotesk','Outfit']),roundness:z.enum(['soft','balanced','sharp']),spacing:z.enum(['comfortable','compact']),motion:z.boolean(),showSamples:z.boolean(),analytics:z.boolean().optional()}),
 pet:z.object({enabled:z.boolean(),name:text(40),greeting:text(120),intro:text(600),autoHint:z.boolean(),hint:text(140)}),
 booking:z.object({preload:z.boolean(),hours:text(160),timezone:z.string().max(80).refine(v=>{try{new Intl.DateTimeFormat('en',{timeZone:v});return true;}catch{return false;}},'Choose a valid time zone.'),location:text(120),duration:z.number().int().min(5).max(240)}),
 sections:z.record(z.boolean()),copy:z.record(text(4000)),labels:z.object({call:text(60),whatsapp:text(40)}).optional()
});
export type PortfolioContent=z.infer<typeof contentSchema>;
