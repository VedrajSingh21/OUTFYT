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
      patch = profilePatch(body);
    const epoch = demoStore.epoch();
    const requestedName =
      "name" in body ? text(body.name, "Name", 80) : undefined;
    const changedLocation = "location" in patch;
    const newWeather = changedLocation
      ? await weatherAt(patch.location)
      : undefined;
    demoStore.assertEpoch(epoch);
    // Re-read after asynchronous work so unrelated concurrent edits are preserved.
    const { user, weather } = demoStore.batch(() => {
      const current = getUser();
      const name = requestedName ?? current.name;
      const weather = changedLocation ? newWeather : current.profile.lastWeather;
      const user = demoStore.update(
        "users",
        userId,
        {
          name: name || "Local Stylist",
          profile: { ...current.profile, ...patch, lastWeather: weather },
        },
        userId,
      );
      return { user, weather };
    });
    res.json({ user, weather });
  }),
);
router.post(
  "/onboarding",
  route(async (req, res) => {
    const body = object(req.body);
    const epoch = demoStore.epoch();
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
    demoStore.assertEpoch(epoch);
    const user = demoStore.batch(() => {
      const current = getUser();
      if (items.length) addWardrobe(items, userId);
      return demoStore.update(
        "users",
        userId,
        {
          onboardingComplete: true,
          profile: { ...current.profile, ...profile, lastWeather: weather },
        },
        userId,
      );
    });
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
