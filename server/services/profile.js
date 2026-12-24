import { demoStore } from "../lib/demoStore.js";
import { object, text, list, RequestError } from "../lib/validation.js";
export const userId = "demo_user";
export function getUser() {
  const current = demoStore.list("users", userId)[0];
  if (current) return current;
  return demoStore.insert("users", {
    id: userId,
    name: "Local Stylist",
    email: "demo@example.invalid",
    onboardingComplete: false,
    profile: {
      preferredOccasions: ["casual"],
      preferredMood: "stylish",
      preferredStyles: ["smart-casual"],
      favoriteColors: [],
      blockedColors: [],
    },
  })[0];
}
export function profilePatch(input) {
  const body = object(input),
    profile = {};
  for (const field of ["location", "preferredMood"])
    if (field in body) profile[field] = text(body[field], field, 100);
  for (const field of [
    "preferredOccasions",
    "preferredStyles",
    "favoriteColors",
    "blockedColors",
  ])
    if (field in body) profile[field] = list(body[field], field, 12);
  if ("skinTone" in body)
    profile.skinTone =
      body.skinTone === null
        ? null
        : text(body.skinTone, "Tone preference", 30);
  for (const field of ["notifications", "wardrobePermissions"])
    if (field in body) {
      if (typeof body[field] !== "boolean")
        throw new RequestError(`${field} must be boolean`);
      profile[field] = body[field];
    }
  return profile;
}
