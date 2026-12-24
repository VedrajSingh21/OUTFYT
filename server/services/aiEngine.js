import { GoogleGenAI } from "@google/genai";
const geminiEnabled =
  process.env.OUTFYT_ENABLE_GEMINI === "true" &&
  Boolean(process.env.GEMINI_API_KEY?.trim()) &&
  Boolean(process.env.GEMINI_MODEL?.trim());
const ai = geminiEnabled
  ? new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY })
  : null;
const neutrals = new Set([
  "black",
  "white",
  "navy",
  "beige",
  "brown",
  "grey",
  "gray",
  "cream",
  "ivory",
  "khaki",
  "denim",
  "unspecified",
]);
const gradients = [
  "from-[#7C6CFF] to-[#B8A9FF]",
  "from-[#FF6B81] to-[#FFA3B3]",
  "from-[#3DD9B4] to-[#7FEED8]",
  "from-[#FFC98B] to-[#FFE0B8]",
];
const sampleSets = [
  [
    "Navy blazer",
    "White button-up shirt",
    "Black jeans",
    "Brown leather boots",
  ],
  ["Oversized hoodie", "Wide-leg trousers", "White sneakers"],
  ["Beige trench", "Black midi skirt", "Loafers"],
  ["Boxy tee", "Tailored trousers", "White sneakers"],
];
const clamp = (n) => Math.max(0, Math.min(100, Math.round(n)));
function hash(value) {
  let h = 2166136261;
  for (const c of String(value)) {
    h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  }
  return h >>> 0;
}
function score(items, context) {
  const palette = items.map((x) => x.color.toLowerCase());
  const accentCount = new Set(palette.filter((c) => !neutrals.has(c))).size;
  const favorites = new Set(
    (context.favoriteColors || []).map((c) => c.toLowerCase()),
  );
  const text = items
    .map((x) => x.name)
    .join(" ")
    .toLowerCase();
  const formal = /formal|interview|office|work|wedding|smart-casual/.test(
    `${context.occasion} ${context.stylePreference}`.toLowerCase(),
  );
  const casual = /streetwear|casual|relax|oversized|college/.test(
    `${context.occasion} ${context.stylePreference} ${context.mood}`.toLowerCase(),
  );
  const cool =
    (context.weather?.temp ?? 24) < 18 ||
    /layers|cold|warm jacket/i.test(context.notes || "");
  const layer = items.some((x) => x.category === "outerwear");
  const weatherMatch = clamp(
    cool ? (layer ? 95 : 62) : layer && context.weather?.temp > 28 ? 55 : 88,
  );
  const moodMatch = clamp(
    70 +
      (formal && /blazer|shirt|trouser|loafer|dress/.test(text) ? 18 : 0) +
      (casual && /tee|hoodie|jeans|sneaker/.test(text) ? 15 : 0) +
      (items.some((x) => x.favorite) ? 5 : 0),
  );
  const darkCount = palette.filter((c) =>
    ["black", "navy", "brown", "maroon", "grey", "gray"].includes(c),
  ).length;
  const requestedDark = /darker|dark palette/.test(
    String(context.notes).toLowerCase(),
  );
  const requestedAccent = /pop of color|accent|bold/.test(
    `${context.notes} ${context.mood}`.toLowerCase(),
  );
  const minimal = /minimal/.test(String(context.stylePreference).toLowerCase());
  const colorHarmony = clamp(
    85 -
      Math.max(0, accentCount - 1) * 17 +
      palette.filter((c) => favorites.has(c)).length * 3 +
      (requestedDark ? darkCount * 4 : 0) +
      (requestedAccent && accentCount === 1 ? 10 : 0) +
      (minimal && accentCount === 0 ? 8 : 0),
  );
  return {
    weatherMatch,
    moodMatch,
    colorHarmony,
    confidence: clamp((weatherMatch + moodMatch + colorHarmony) / 3),
  };
}
function wrap(items, context, index, options, sample = false) {
  const { seed, mode } = options;
  const names = items.map((x) => (typeof x === "string" ? x : x.name));
  const scores = sample
    ? { weatherMatch: 0, moodMatch: 0, colorHarmony: 0, confidence: 0 }
    : score(items, context);
  const palette = sample
    ? "illustrative pieces"
    : [...new Set(items.map((x) => x.color))].join(", ");
  return {
    id: crypto.randomUUID(),
    name: sample
      ? [
          "Smart Casual Example",
          "Streetwear Example",
          "Minimal Example",
          "Clean Fit Example",
        ][index]
      : `${mode === "variation" ? "Fresh" : "Curated"} ${context.stylePreference || "everyday"} ${index + 1}`,
    items: names,
    itemIds: sample ? [] : items.map((x) => x.id),
    sample,
    engine: sample ? "sample" : "local-rules",
    reasoning: sample
      ? "Illustrative outfit only; add compatible garments to generate a look from your own wardrobe."
      : `Your wardrobe: ${palette}. A ${context.occasion || "casual"} outfit assembled from compatible garment categories. Scores are rule-based styling hints, not probabilities.`,
    whyNot: sample
      ? "This example does not represent items you own."
      : `Blocked colors and archived items are excluded. ${items.some((x) => x.category === "outerwear") ? "Layer included for versatility." : "Add a layer if conditions feel cool."}`,
    occasion: context.occasion || "Casual",
    mood: context.mood || "stylish",
    emoji: ["✨", "👟", "👔", "🎯"][index % 4],
    gradient: gradients[index % 4],
    ...scores,
  };
}
export async function generateOutfits(
  wardrobe,
  context,
  count = 3,
  options = {},
) {
  count = Math.max(1, Math.min(4, Number.isInteger(count) ? count : 3));
  const seed = Number.isSafeInteger(options.seed) ? options.seed : Date.now();
  const mode = options.mode === "variation" ? "variation" : "fresh";
  const blocked = new Set(
    (context.blockedColors || []).map((c) => c.toLowerCase()),
  );
  const notes = String(context.notes || "").toLowerCase();
  const usable = wardrobe.filter(
    (x) =>
      !x.archived &&
      !blocked.has(x.color.toLowerCase()) &&
      (!/no heels/.test(notes) || !/heel/i.test(x.name)),
  );
  const pool = (category) =>
    usable.filter((x) => x.category === category).slice(0, 20);
  const tops = pool("tops"),
    bottoms = pool("bottoms"),
    dresses = pool("dresses"),
    shoes = pool("shoes"),
    layers = pool("outerwear"),
    accessories = pool("accessories");
  const bases = [
    ...tops.flatMap((top) => bottoms.map((bottom) => [top, bottom])),
    ...dresses.map((d) => [d]),
  ];
  if (!bases.length)
    return wardrobe.length
      ? []
      : sampleSets
          .slice(0, count)
          .map((items, i) => wrap(items, context, i, { seed, mode }, true));
  const cool = (context.weather?.temp ?? 24) < 18 || /layers|cold/.test(notes),
    formal = /formal|office|work|wedding|interview/.test(
      String(context.occasion).toLowerCase(),
    );
  const candidates = [];
  const seen = new Set();
  for (const base of bases)
    for (const shoe of shoes.length ? shoes : [null]) {
      const extra =
        (cool || formal) && layers.length
          ? layers[hash(`${seed}:${base[0].id}:${shoe?.id}`) % layers.length]
          : null;
      const accessory =
        accessories.length &&
        /bold|party|date|wedding/.test(
          `${context.mood} ${context.occasion}`.toLowerCase(),
        )
          ? accessories[hash(`${seed}:${base[0].id}`) % accessories.length]
          : null;
      const combo = [...base, shoe, extra, accessory].filter(Boolean);
      const key = combo
        .map((x) => x.id)
        .sort()
        .join("|");
      if (seen.has(key)) continue;
      seen.add(key);
      candidates.push({
        combo,
        score: score(combo, context).confidence,
        tie: hash(`${seed}:${key}`),
      });
    }
  candidates.sort((a, b) => b.score - a.score || a.tie - b.tie);
  return candidates
    .slice(0, count)
    .map(({ combo }, i) => wrap(combo, context, i, { seed, mode }));
}
const refinements = {
  formal: "Choose tailored pieces and neutral tones.",
  casual: "Try relaxed pieces and comfortable footwear.",
  layers: "Add an available jacket or coat.",
  streetwear: "Try a relaxed silhouette and sneakers.",
  luxury: "Try a restrained palette and a refined accessory.",
  minimal: "Keep a neutral palette and a simple silhouette.",
  darker: "Try navy or black pieces from your wardrobe.",
  korean: "Try clean proportions and structured trousers.",
  color: "Use one accent color with neutral basics.",
};
export async function refineOutfitChat(message, wardrobe, memory, lastOutfit) {
  const intent = message.toLowerCase();
  const context = {
    occasion: memory.preferredOccasions?.[0] || "Casual",
    mood: memory.preferredMood,
    stylePreference: memory.preferredStyles?.[0] || "smart-casual",
    favoriteColors: memory.favoriteColors,
    blockedColors: memory.blockedColors,
    weather: memory.lastWeather,
    notes: message,
  };
  const occasion = [
    "office",
    "interview",
    "wedding",
    "party",
    "college",
    "travel",
    "date",
    "work",
    "casual",
  ].find((x) => new RegExp(`\\b${x}\\b`).test(intent));
  if (occasion) context.occasion = occasion;
  const refinement = Object.keys(refinements).find((key) =>
    intent.includes(key),
  );
  let content =
    "Tell me the occasion or ask me to generate an outfit from your wardrobe.";
  let outfits = [];
  if (
    refinement ||
    occasion ||
    /outfit|recommend|generate|style|look|wear/.test(intent)
  ) {
    if (refinement === "formal") context.stylePreference = "formal";
    else if (refinement === "streetwear")
      context.stylePreference = "streetwear";
    else if (refinement === "minimal") context.stylePreference = "minimal";
    else if (refinement === "casual") context.stylePreference = "smart-casual";
    else if (refinement === "luxury") context.stylePreference = "luxury";
    else if (refinement === "korean") context.stylePreference = "clean-fit";
    outfits = await generateOutfits(wardrobe, context, 3, {
      seed: Date.now(),
      mode: refinement ? "variation" : "fresh",
    });
    content = `${refinement ? refinements[refinement] + " " : ""}${outfits.length ? (outfits[0].sample ? "Here are sample outfits from the local demo; add wardrobe items to customize." : "Here are local, rule-based combinations from your wardrobe.") : "Add a top and bottom (or dress), and check that they are not archived or blocked by your color preferences."}`;
  } else if (/compare/.test(intent) && lastOutfit)
    content = `Compare ${lastOutfit.name} with an alternate in Outfit Studio; the scores are heuristic styling hints.`;
  if (ai) {
    try {
      const response = await ai.models.generateContent({
        model: process.env.GEMINI_MODEL,
        contents: `Offer brief styling guidance for this user request. No personal profile, image or wardrobe inventory is included. Do not assert what the user owns. Request: ${message}`,
        config: { maxOutputTokens: 200 },
      });
      if (typeof response.text === "string" && response.text.trim())
        content = `Optional Gemini guidance: ${response.text.trim().slice(0, 1200)}\n\n${content}`;
    } catch {
      console.warn("Optional Gemini guidance unavailable.");
    }
  }
  return { content, outfits };
}
export function buildStyleMemory(_userId, wardrobe, history, profile = {}) {
  const active = wardrobe.filter((x) => !x.archived),
    counts = new Map();
  for (const row of active)
    counts.set(row.color, (counts.get(row.color) || 0) + 1);
  const top = [...counts].sort((a, b) => b[1] - a[1])[0];
  const insights = top
    ? [`Your wardrobe contains ${top[1]} ${top[0]} item(s).`]
    : [];
  const recent = history
    .filter(
      (h) => h.type === "outfit_session" && h.outfits?.[0]?.itemIds?.length,
    )
    .slice(0, 6);
  const last = recent[0]?.outfits?.[0]?.itemIds || [];
  const repeated = recent
    .slice(1)
    .some(
      (h) => h.outfits[0].itemIds.filter((i) => last.includes(i)).length >= 2,
    );
  return {
    favoriteColors: profile.favoriteColors?.length
      ? profile.favoriteColors
      : top
        ? [top[0]]
        : [],
    blockedColors: profile.blockedColors || [],
    preferredStyles: profile.preferredStyles?.length
      ? profile.preferredStyles
      : ["smart-casual"],
    preferredMood: profile.preferredMood || "stylish",
    preferredOccasions: profile.preferredOccasions?.length
      ? profile.preferredOccasions
      : ["casual"],
    location: profile.location,
    lastWeather: profile.lastWeather,
    insights,
    repeatWarning: repeated
      ? "A similar combination appeared in your recent recommendations."
      : null,
    wardrobeCount: active.length,
    likes: [],
    dislikes: [],
  };
}
