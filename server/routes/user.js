import { Router } from "express";
import { demoStore } from "../lib/demoStore.js";
import { route, object, text, RequestError } from "../lib/validation.js";
import { getUser, profilePatch, userId } from "../services/profile.js";
import { parseWardrobe, addWardrobe } from "../services/wardrobe.js";
import { fetchWeather, geocodeCity } from "../services/weather.js";
const router = Router();
async function weatherAt(location) {
  if (!location) return null;
  const geo = await geocodeCity(location);
  return fetchWeather(geo?.name || location, geo?.lat, geo?.lon);
}
router.get(
  "/profile",
  route((_req, res) => res.json({ user: getUser() })),
);
router.patch(
  "/profile",
  route(async (req, res) => {
    const body = object(req.body),
      current = getUser(),
      patch = profilePatch(body);
    const name = "name" in body ? text(body.name, "Name", 80) : current.name;
    const weather =
      "location" in patch
        ? await weatherAt(patch.location)
        : current.profile.lastWeather;
    const user = demoStore.update(
      "users",
      userId,
      {
        name: name || "Local Stylist",
        profile: { ...current.profile, ...patch, lastWeather: weather },
      },
      userId,
    );
    res.json({ user, weather });
  }),
);
router.post(
  "/onboarding",
  route(async (req, res) => {
    const body = object(req.body),
      current = getUser();
    const profile = profilePatch({
      location: body.location || "",
      preferredOccasions: body.occasions || [],
      preferredMood: body.mood || "stylish",
      preferredStyles: body.styles || [],
      favoriteColors: body.favoriteColors || [],
      skinTone: null,
    });
    const items = body.wardrobeText ? parseWardrobe(body.wardrobeText) : [];
    const weather = await weatherAt(profile.location);
    if (items.length) addWardrobe(items, userId);
    const user = demoStore.update(
      "users",
      userId,
      {
        onboardingComplete: true,
        profile: { ...current.profile, ...profile, lastWeather: weather },
      },
      userId,
    );
    res.json({ user, weather });
  }),
);
router.post(
  "/reset",
  route((req, res) => {
    if (req.body?.confirm !== "RESET LOCAL DATA")
      throw new RequestError("Confirmation required");
    demoStore.reset();
    res.json({ ok: true });
  }),
);
export default router;
