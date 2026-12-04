import { db } from "@/server/db";
import { faq, terms, testimonials } from "../seed-data/content";

const escape = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// The mock said data stays in the browser; with a backend that is no longer true.
const PRIVACY_NOTE = "اطلاعات سفارش در سرورهای فروشگاه نگهداری می‌شود و دسترسی به آن محدود به کارکنان مجاز است.";

export async function seedContent() {
  // FAQ: the home page shows a fixed selection of these questions
  const onHome = new Set([faq[0].items[0], faq[1].items[0], faq[1].items[1], faq[2].items[0], faq[2].items[1], faq[3].items[0]].map((item) => item.q));
  if ((await db.faqCategory.count()) === 0) {
    for (const [index, group] of faq.entries()) {
      await db.faqCategory.create({
        data: {
          slug: group.id,
          title: group.title,
          sortOrder: index,
          faqs: { create: group.items.map((item, i) => ({ question: item.q, answer: item.a, sortOrder: i, showOnHome: onHome.has(item.q) })) },
        },
      });
    }
    console.log(`  • ${faq.length} FAQ groups`);
  } else console.log("  • FAQ already exists, skipped");

  if ((await db.testimonial.count()) === 0) {
    await db.testimonial.createMany({
      data: testimonials.map((t, i) => ({ authorName: t.author, city: t.city, rating: t.rating, body: t.body, sortOrder: i })),
    });
    console.log(`  • ${testimonials.length} testimonials`);
  } else console.log("  • testimonials already exist, skipped");

  const termsHtml = terms
    .map((section) => {
      const paragraphs = section.id === "privacy" ? [section.paragraphs[0], PRIVACY_NOTE] : section.paragraphs;
      return `<h2 id="${section.id}">${escape(section.title)}</h2>${paragraphs.map((p) => `<p>${escape(p)}</p>`).join("")}`;
    })
    .join("");
  await db.page.upsert({
    where: { slug: "terms" },
    create: { slug: "terms", title: "قوانین و مقررات", content: termsHtml, metaDescription: "شرایط استفاده از فروشگاه، ارسال، بازگشت کالا و حریم خصوصی." },
    update: {},
  });
  console.log("  • terms page");

  await db.postCategory.upsert({
    where: { slug: "guides" },
    create: { slug: "guides", name: "راهنمای خرید", description: "راهنمای انتخاب، نگهداری و سرویس محصولات" },
    update: {},
  });
  console.log("  • blog category");
}
