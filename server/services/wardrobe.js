import { demoStore } from "../lib/demoStore.js";
import { object, text, list, RequestError } from "../lib/validation.js";
const definitions = [
  [
    "shoes",
    /\b(sneakers?|boots?|loafers?|sandals?|heels?|shoes?|trainers?|flats?)\b/i,
  ],
  ["outerwear", /\b(blazers?|jackets?|coats?|trench|cardigans?|vests?)\b/i],
  ["bottoms", /\b(jeans|trousers|pants|skirt|shorts|leggings|cargo)\b/i],
  ["dresses", /\b(dress|gown|jumpsuit|saree|sari)\b/i],
  ["accessories", /\b(bag|belt|scarf|hat|watch|jewelry|earrings|socks|cap)\b/i],
  ["tops", /\b(shirt|t-shirt|tee|hoodie|sweater|blouse|polo|kurta|top)\b/i],
];
const colors = [
  "black",
  "white",
  "navy",
  "blue",
  "beige",
  "brown",
  "grey",
  "gray",
  "cream",
  "ivory",
  "green",
  "red",
  "pink",
  "purple",
  "lavender",
  "yellow",
  "orange",
  "maroon",
  "olive",
  "teal",
  "khaki",
  "denim",
];
const categories = new Set([...definitions.map(([key]) => key), "other"]);
export function parseWardrobe(raw) {
  if (typeof raw !== "string" || raw.length > 3000)
    throw new RequestError("Wardrobe text must be up to 3000 characters");
  const items = raw
    .split(/[,;\r\n]+/)
    .map((value) => value.trim())
    .filter(Boolean);
  if (!items.length || items.length > 30)
    throw new RequestError("Add 1–30 wardrobe items at a time");
  return items.map((name) => {
    const clean = text(name, "Item name", 100);
    const category =
      definitions.find(([, matcher]) => matcher.test(clean))?.[0] || "other";
    const color =
      colors.find((c) => new RegExp(`\\b${c}\\b`, "i").test(clean)) ||
      "unspecified";
    return { name: clean, category, color, source: "keyword-preview" };
  });
}
function image(value) {
  if (
    typeof value !== "string" ||
    value.length > 400000 ||
    !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(value)
  ) {
    throw new RequestError(
      "Image must be a small local JPEG/PNG/WebP thumbnail",
    );
  }
  const [header, encoded] = value.split(",");
  const bytes = Buffer.from(encoded, "base64");
  const valid = header.includes("jpeg")
    ? bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
    : header.includes("png")
      ? bytes
          .subarray(0, 8)
          .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
      : bytes.subarray(0, 4).toString() === "RIFF" &&
        bytes.subarray(8, 12).toString() === "WEBP";
  if (!valid || bytes.length > 290000)
    throw new RequestError("Invalid image thumbnail");
  return value;
}
export function validateWardrobeItem(input, current = null) {
  const item = object(input, "Wardrobe item");
  const result = {};
  for (const field of ["name", "category", "color"]) {
    if (item[field] !== undefined || !current)
      result[field] = text(item[field], field, field === "name" ? 100 : 40);
  }
  if ("name" in result && !result.name)
    throw new RequestError("Item name required");
  if ("category" in result && !categories.has(result.category))
    throw new RequestError("Unknown category");
  if ("color" in result && !result.color)
    throw new RequestError("Color required");
  for (const field of ["favorite", "archived", "recentlyUsed"])
    if (field in item) {
      if (typeof item[field] !== "boolean")
        throw new RequestError(`${field} must be boolean`);
      result[field] = item[field];
    }
  if ("tags" in item) result.tags = list(item.tags, "Tags");
  if ("imageUrl" in item)
    result.imageUrl = item.imageUrl === null ? null : image(item.imageUrl);
  return result;
}
export function addWardrobe(items, userId) {
  if (!Array.isArray(items) || !items.length || items.length > 30)
    throw new RequestError("Provide 1–30 confirmed items");
  const existing = demoStore.list("wardrobe_items", userId);
  if (existing.length + items.length > 150)
    throw new RequestError("Local wardrobe limit is 150 items");
  const rows = items.map((item) => ({
    favorite: false,
    archived: false,
    recentlyUsed: false,
    ...validateWardrobeItem(item),
    id: crypto.randomUUID(),
    user_id: userId,
    confirmed: true,
    createdAt: new Date().toISOString(),
  }));
  return demoStore.insert("wardrobe_items", rows);
}
export function mergeWardrobe(userId) {
  const rows = demoStore.list("wardrobe_items", userId);
  const groups = new Map();
  for (const row of rows) {
    // Distinct photos or archived states can represent separate garments; never merge those automatically.
    const key = JSON.stringify([
      row.name.toLowerCase(),
      row.category,
      row.color.toLowerCase(),
      row.archived,
      row.imageUrl || null,
    ]);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
  }
  return demoStore.batch(() => {
    let merged = 0,
      count = 0;
    for (const group of groups.values())
      if (group.length > 1) {
        const [keep, ...remove] = group;
        demoStore.update(
          "wardrobe_items",
          keep.id,
          {
            favorite: group.some((x) => x.favorite),
            recentlyUsed: group.some((x) => x.recentlyUsed),
            tags: [...new Set(group.flatMap((x) => x.tags || []))],
          },
          userId,
        );
        merged += demoStore.remove(
          "wardrobe_items",
          remove.map((x) => x.id),
          userId,
        );
        count++;
      }
    return { merged, groups: count };
  });
}
