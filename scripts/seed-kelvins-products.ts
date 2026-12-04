import { prisma } from "../src/lib/prisma.ts";

const EMAIL = "chukwuemekagodwinpraise@gmail.com";
const user = await prisma.user.findUnique({
  where: { email: EMAIL },
  select: { store: { select: { id: true, _count: { select: { products: true } } } } },
});
const storeId = user?.store?.id;
if (!storeId) throw new Error("No store for this account.");
if (user!.store!._count.products > 0) throw new Error("Store already has products; aborting.");

const slugify = (s: string) =>
  s.toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const img = (seed: string, n: number) => `https://picsum.photos/seed/${seed}-${n}/1000/1000`;

const categories = [
  { name: "Fashion", description: "Everyday and occasion wear, plus bags and shoes." },
  { name: "Beauty & Care", description: "Skincare and hair care made with natural ingredients." },
  { name: "Home & Living", description: "Decor and kitchen pieces for a warmer home." },
];

type Seed = {
  cat: string; name: string; description: string; extraInfo: string;
  price: number; discountPrice?: number; quantity: number;
  featured?: boolean; hotDeal?: boolean; recent?: boolean;
  options?: { options: string[]; note?: string; asTemplate?: boolean; templateName?: string };
};

const products: Seed[] = [
  { cat: "Fashion", name: "Linen Summer Shirt", description: "A breathable short-sleeve linen shirt with a relaxed fit. Works for the office, weekends and travel.", extraInfo: "Machine wash cold. 100% linen.", price: 18500, discountPrice: 15900, quantity: 40, featured: true,
    options: { options: ["S:0", "M:0", "L:0", "XL:1000"], asTemplate: true, templateName: "Clothing sizes", note: "Choose your usual size. Size chart available on request." } },
  { cat: "Fashion", name: "Ankara Print Midi Dress", description: "A flowing midi dress in bold Ankara print with a tie waist. Made by local tailors in small batches.", extraInfo: "Hand wash recommended. Lined bodice.", price: 32000, quantity: 18, hotDeal: true,
    options: { options: ["S:0", "M:0", "L:0", "XL:2000"], asTemplate: true, templateName: "Clothing sizes", note: "Made to order in 3 working days if your size is out of stock." } },
  { cat: "Fashion", name: "Canvas Low-Top Sneakers", description: "Lightweight low-top canvas sneakers with a cushioned insole and rubber sole for all-day wear.", extraInfo: "Wipe clean with a damp cloth.", price: 22000, discountPrice: 19500, quantity: 25, recent: true,
    options: { options: ["40:0", "41:0", "42:0", "43:0", "44:0"], note: "EU sizes. Runs true to size." } },
  { cat: "Fashion", name: "Leather Crossbody Bag", description: "A compact crossbody bag in full-grain leather with an adjustable strap and zip pocket inside.", extraInfo: "Genuine leather. Dimensions 22 x 16 x 6 cm.", price: 27500, quantity: 12,
    options: { options: ["Tan:0", "Black:0", "Chestnut:500"] } },

  { cat: "Beauty & Care", name: "Shea Butter Body Cream", description: "A rich, unscented body cream whipped with raw shea butter and vitamin E. Deeply moisturises dry skin.", extraInfo: "200 ml jar. Store away from direct sunlight.", price: 6500, quantity: 60, featured: true,
    options: { options: ["Unscented:0", "Lavender:300"], note: "Choose a fragrance." } },
  { cat: "Beauty & Care", name: "Black Soap Face Wash", description: "A gentle African black soap cleanser made with plantain skin and cocoa pod ash. Suits oily and combination skin.", extraInfo: "150 g bar. Patch test before first use.", price: 3200, discountPrice: 2800, quantity: 80, hotDeal: true,
    options: { options: ["Original:0", "Tea tree:400"] } },
  { cat: "Beauty & Care", name: "Argan Oil Hair Serum", description: "A lightweight serum with cold-pressed argan oil to tame frizz, add shine and protect against heat styling.", extraInfo: "100 ml pump bottle. Apply to damp or dry ends.", price: 8900, quantity: 35, recent: true,
    options: { options: ["Standard:0", "Travel size 50 ml:-3000"], note: "Travel size is a 50 ml bottle." } },

  { cat: "Home & Living", name: "Woven Raffia Basket", description: "A hand-woven raffia basket with leather handles. Good for storage, laundry or a fruit bowl.", extraInfo: "Diameter 30 cm. Spot clean only.", price: 12000, quantity: 20, featured: true,
    options: { options: ["Small:0", "Large:2500"] } },
  { cat: "Home & Living", name: "Ceramic Pour-Over Mug Set", description: "A set of two hand-glazed ceramic mugs with a matching pour-over coffee dripper. Dishwasher safe.", extraInfo: "Set contains 2 mugs (300 ml) and 1 dripper.", price: 24500, discountPrice: 21900, quantity: 15,
    options: { options: ["Sand:0", "Sage:0", "Terracotta:0"] } },
  { cat: "Home & Living", name: "Soy Wax Scented Candle", description: "A hand-poured soy wax candle in a glass jar with a cotton wick. Burns for around 40 hours.", extraInfo: "Burn time approx. 40 hours. Keep the wick trimmed to 5 mm.", price: 4800, quantity: 50, recent: true,
    options: { options: ["Vanilla:0", "Sandalwood:0", "Citrus:0"], note: "Pick a scent." } },
];

const created = await prisma.$transaction(async (tx) => {
  const catIds = new Map<string, string>();
  for (const c of categories) {
    const row = await tx.productCategory.create({
      data: { storeId, name: c.name, slug: slugify(c.name), description: c.description, image: img(slugify(c.name), 0) },
      select: { id: true, name: true },
    });
    catIds.set(c.name, row.id);
  }

  const out: string[] = [];
  for (const p of products) {
    const slug = slugify(p.name);
    const row = await tx.product.create({
      data: {
        storeId,
        name: p.name,
        slug,
        description: p.description,
        extraInfo: p.extraInfo,
        price: p.price,
        discountPrice: p.discountPrice ?? null,
        quantity: p.quantity,
        availability: true,
        featured: p.featured ?? false,
        hotDeal: p.hotDeal ?? false,
        recent: p.recent ?? true,
        categoryId: catIds.get(p.cat)!,
        images: {
          create: [1, 2, 3].map((n, idx) => ({
            url: img(slug, n),
            isThumbnail: idx === 0,
            order: idx,
          })),
        },
        options: p.options
          ? {
              create: [{
                options: p.options.options,
                asTemplate: p.options.asTemplate ?? false,
                templateName: p.options.templateName ?? null,
                note: p.options.note ?? null,
              }],
            }
          : undefined,
      },
      select: { id: true, name: true, slug: true },
    });
    out.push(`${p.name} -> ${slug} (${row?.id ?? "no-row"})`);
  }
  return out;
}, { maxWait: 15000, timeout: 120000 });

console.log(created.join("\n"));
await prisma.$disconnect();
