import { Router } from "express";
import { demoStore } from "../lib/demoStore.js";
import {
  route,
  object,
  text,
  list,
  RequestError,
  notFound,
} from "../lib/validation.js";
import { generateOutfits } from "../services/aiEngine.js";
import { getContext, addHistory } from "../services/localContext.js";
import { userId } from "../services/profile.js";
import { fetchWeather, geocodeCity } from "../services/weather.js";
const router = Router();
router.post(
  "/generate",
  route(async (req, res) => {
    const body = object(req.body),
      { wardrobe, memory } = getContext();
    const epoch = demoStore.epoch();
    const context = {
      occasion: text(
        body.occasion,
        "Occasion",
        80,
        memory.preferredOccasions[0],
      ),
      mood: text(body.mood, "Mood", 80, memory.preferredMood),
      stylePreference: text(
        body.stylePreference,
        "Style",
        80,
        memory.preferredStyles[0],
      ),
      notes: text(body.notes, "Notes", 300, ""),
      favoriteColors: memory.favoriteColors,
      blockedColors: memory.blockedColors,
    };
    const location = text(
      body.useDestination
        ? body.destinationLocation
        : body.currentLocation || body.location,
      "City",
      100,
      memory.location || "",
    );
    if (location) {
      const geo = await geocodeCity(location);
      context.weather = await fetchWeather(
        geo?.name || location,
        geo?.lat,
        geo?.lon,
      );
      context.location = location;
    } else context.weather = memory.lastWeather;
    const outfits = await generateOutfits(wardrobe, context, body.count, {
      seed: body.seed,
      mode: body.mode,
    });
    demoStore.assertEpoch(epoch);
    const entry = addHistory({ type: "outfit_session", outfits, context });
    res.json({
      outfits,
      sessionId: entry.id,
      memory: getContext().memory,
      weather: context.weather,
    });
  }),
);
router.get(
  "/memory",
  route((_req, res) => res.json({ memory: getContext().memory })),
);
router.post(
  "/save",
  route((req, res) => {
    const body = object(req.body),
      candidate = object(body.outfit, "Outfit");
    const source = getContext()
      .history.flatMap((h) => h.outfits || [])
      .find((o) => o.id === candidate.id);
    if (!source) notFound("Generate or chat about an outfit before saving it");
    const collectionId = body.collectionId || null;
    if (
      collectionId &&
      !demoStore.list("collections", userId).some((c) => c.id === collectionId)
    )
      notFound("Collection not found");
    const tags = body.tags === undefined ? [] : list(body.tags, "Tags", 10);
    const existing = demoStore
      .list("saved_looks", userId)
      .find((x) => x.sourceId === source.id && x.collectionId === collectionId);
    if (existing) return res.json({ saved: existing });
    const saved = demoStore.batch(() => {
      const record = demoStore.insert("saved_looks", {
        ...source,
        sourceId: source.id,
        id: crypto.randomUUID(),
        user_id: userId,
        collectionId,
        tags,
        savedAt: new Date().toISOString(),
      })[0];
      for (const id of source.itemIds || [])
        demoStore.update("wardrobe_items", id, { recentlyUsed: true }, userId);
      addHistory({ type: "saved", outfit: record });
      return record;
    });
    res.status(201).json({ saved });
  }),
);
export default router;
