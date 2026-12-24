import { Router } from "express";
import { demoStore } from "../lib/demoStore.js";
import { route, notFound } from "../lib/validation.js";
import {
  addWardrobe,
  parseWardrobe,
  validateWardrobeItem,
  mergeWardrobe,
} from "../services/wardrobe.js";
const router = Router();
const userId = "demo_user";
router.get(
  "/",
  route((_req, res) =>
    res.json({ items: demoStore.list("wardrobe_items", userId) }),
  ),
);
router.post(
  "/preview",
  route((req, res) => {
    const items = parseWardrobe(req.body?.text);
    res.json({ items, count: items.length });
  }),
);
router.post(
  "/confirm",
  route((req, res) => {
    const items = addWardrobe(req.body?.items, userId);
    res.status(201).json({ items, count: items.length });
  }),
);
router.post(
  "/text",
  route((req, res) => {
    const items = addWardrobe(parseWardrobe(req.body?.text), userId);
    res.status(201).json({ items, count: items.length });
  }),
);
router.post(
  "/merge-duplicates",
  route((_req, res) => res.json(mergeWardrobe(userId))),
);
router.patch(
  "/:id",
  route((req, res) => {
    const current = demoStore
      .list("wardrobe_items", userId)
      .find((x) => x.id === req.params.id);
    if (!current) notFound("Wardrobe item not found");
    const item = demoStore.update(
      "wardrobe_items",
      req.params.id,
      validateWardrobeItem(req.body, current),
      userId,
    );
    res.json({ ok: true, item });
  }),
);
router.delete(
  "/:id",
  route((req, res) => {
    if (!demoStore.remove("wardrobe_items", [req.params.id], userId))
      notFound("Wardrobe item not found");
    res.json({ ok: true });
  }),
);
export default router;
