const DEFAULT_FALLBACK_IMAGE =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="450" viewBox="0 0 800 450">
      <rect width="800" height="450" fill="#f1f5f9"/>
      <rect x="24" y="24" width="752" height="402" rx="16" fill="#ffffff" stroke="#cbd5e1" stroke-width="2"/>
      <text x="400" y="215" text-anchor="middle" fill="#334155" font-family="Arial, sans-serif" font-size="28" font-weight="bold">FoodLoop Donation</text>
      <text x="400" y="255" text-anchor="middle" fill="#64748b" font-family="Arial, sans-serif" font-size="18">Representative Meal Preview</text>
    </svg>`
  );

const MEAL_IMAGE_RULES: Array<{
  keywords: string[];
  imageUrl: string;
}> = [
  // Tatlılar
  { keywords: ["sekerpare", "şekerpare"], imageUrl: "/meals/sekerpare.jpg" },
  { keywords: ["revani"], imageUrl: "/meals/revani.jpg" },
  { keywords: ["kazandibi"], imageUrl: "/meals/kazandibi.jpg" },
  { keywords: ["sutlac", "sütlaç", "rice pudding"], imageUrl: "/meals/sutlac.jpg" },
  { keywords: ["kunefe", "künefe"], imageUrl: "/meals/kunefe.jpg" },
  { keywords: ["baklava"], imageUrl: "/meals/baklava.jpg" },
  { keywords: ["eclair", "ekler"], imageUrl: "/meals/eclairs.jpg" },

  // Çorbalar
  { keywords: ["yayla corbasi", "yayla çorbası", "yogurt soup"], imageUrl: "/meals/yayla-corbasi.jpg" },
  { keywords: ["red lentil soup", "lentil soup", "mercimek corbasi", "mercimek çorbası"], imageUrl: "/meals/lentil-soup.jpg" },

  // Hamur İşleri & Fast Food
  { keywords: ["su boregi", "su böreği"], imageUrl: "/meals/su-boregi.jpg" },
  { keywords: ["spinach and feta pie", "ispanakli borek", "ıspanaklı börek"], imageUrl: "/meals/spinach-pie.jpg" },
  { keywords: ["cheese and olive pastries", "pogaca", "poğaça", "pastries"], imageUrl: "/meals/pastries.jpg" },
  { keywords: ["kiymali pide", "kıymalı pide", "pide"], imageUrl: "/meals/pide.jpg" },
  { keywords: ["lahmacun", "beef flatbread"], imageUrl: "/meals/lahmacun.jpg" },
  { keywords: ["pizza", "pizzas"], imageUrl: "/meals/pizza.jpg" },
  { keywords: ["chicken wrap", "wrap"], imageUrl: "/meals/chicken-wrap.jpg" },

  // Ana Yemekler & Mezeler
  { keywords: ["tavuk sis", "tavuk şiş", "chicken skewers"], imageUrl: "/meals/tavuk-sis.jpg" },
  { keywords: ["icli kofte", "içli köfte", "bulgur dumplings"], imageUrl: "/meals/icli-kofte.jpg" },
  { keywords: ["mercimek koftesi", "mercimek köftesi"], imageUrl: "/meals/mercimek-kofte.jpg" },
  { keywords: ["yaprak sarma", "sarma", "grape leaves"], imageUrl: "/meals/sarma.jpg" },
  { keywords: ["kuru fasulye", "white bean stew"], imageUrl: "/meals/kuru-fasulye.jpg" },
  { keywords: ["iskender"], imageUrl: "/meals/iskender.jpg" },
  { keywords: ["carniyarik", "karnıyarık", "stuffed eggplant"], imageUrl: "/meals/karniyarik.jpg" },
  { keywords: ["hunkar begendi", "hünkar beğendi", "eggplant puree"], imageUrl: "/meals/hunkar-begendi.jpg" },
  { keywords: ["manti", "mantı"], imageUrl: "/meals/manti.jpg" },
  { keywords: ["adana kebap", "adana kebab", "kebap"], imageUrl: "/meals/adana-kebap.jpg" },
  { keywords: ["beef stew", "tas kebabi"], imageUrl: "/meals/beef-stew.jpg" },
];

export const FALLBACK_FOOD_IMAGE = DEFAULT_FALLBACK_IMAGE;

export function resolveFoodImage(
  title: string,
  description: string | null | undefined,
  foodCategory: string
): string {
  const haystack = `${title} ${description ?? ""} ${foodCategory}`.toLowerCase();

  for (const entry of MEAL_IMAGE_RULES) {
    if (entry.keywords.some((kw) => haystack.includes(kw))) {
      return entry.imageUrl;
    }
  }

  return FALLBACK_FOOD_IMAGE;
}