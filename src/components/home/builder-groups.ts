// The builder's part choices. Plain data, shared by the server (to load the products) and the client.
import type { QalyanOptions } from "@/three/qalyan";

export interface Choice {
  slug: string;
  label: string;
  look: Partial<QalyanOptions>;
}

// each choice is a real catalogue product
export const GROUPS: { title: string; choices: Choice[] }[] = [
  {
    title: "شیشه",
    choices: [
      { slug: "glass-bell", label: "مخروطی آبی", look: { shape: "cone", glass: "#2f6fff" } },
      { slug: "glass-globe", label: "کروی سرخ", look: { shape: "sphere", glass: "#e0444e" } },
      { slug: "glass-flask", label: "تراش فیروزه‌ای", look: { shape: "facet", glass: "#19b7b0" } },
      { slug: "glass-green", label: "کروی دودی", look: { shape: "sphere", glass: "#8fa3b8" } },
    ],
  },
  {
    title: "تنه و سینی",
    choices: [
      { slug: "stem-steel", label: "استیل", look: { stem: "steel" } },
      { slug: "stem-wood", label: "گردو", look: { stem: "wood" } },
      { slug: "stem-brass", label: "شامپاینی", look: { stem: "champagne" } },
    ],
  },
  {
    title: "سری",
    choices: [
      { slug: "bowl-black", label: "مشکی", look: { bowl: "#23252c" } },
      { slug: "bowl-turquoise", label: "فیروزه‌ای", look: { bowl: "#19a7a1" } },
      { slug: "bowl-clay", label: "سفالی", look: { bowl: "#b8562f" } },
    ],
  },
  {
    title: "شلنگ",
    choices: [
      { slug: "hose-black", label: "مشکی", look: { hose: "#20232a" } },
      { slug: "hose-blue", label: "آبی", look: { hose: "#2f5fd0" } },
      { slug: "hose-red", label: "سرخ", look: { hose: "#c93a44" } },
      { slug: "hose-cream", label: "روشن", look: { hose: "#d9d4cb" } },
    ],
  },
];

export const BUILDER_SLUGS = GROUPS.flatMap((group) => group.choices.map((choice) => choice.slug));
