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
import { userId } from "../services/profile.js";
const router = Router();
const collections = () => demoStore.list("collections", userId);
router.get(
  "/",
  route((_req, res) =>
    res.json({
      looks: demoStore.list("saved_looks", userId),
      collections: collections(),
    }),
  ),
);
router.post(
  "/collections",
  route((req, res) => {
    const body = object(req.body),
      name = text(body.name, "Collection name", 60);
    if (!name) throw new RequestError("Collection name required");
    if (collections().some((x) => x.name.toLowerCase() === name.toLowerCase()))
      throw new RequestError("Collection already exists");
    const collection = demoStore.insert("collections", {
      id: crypto.randomUUID(),
      user_id: userId,
      name,
      color: "#7C6CFF",
      createdAt: new Date().toISOString(),
    })[0];
    res.status(201).json({ collection });
  }),
);
router.patch(
  "/:id",
  route((req, res) => {
    const body = object(req.body);
    const patch = {};
    if ("collectionId" in body) {
      const collectionId = body.collectionId;
      if (collectionId !== null && typeof collectionId !== "string")
        throw new RequestError("Collection id must be a string or null");
      if (
        collectionId !== null &&
        !collections().some((c) => c.id === collectionId)
      )
        notFound("Collection not found");
      patch.collectionId = collectionId;
    }
    if ("tags" in body) patch.tags = list(body.tags, "Tags", 10);
    const saved = demoStore.update(
      "saved_looks",
      req.params.id,
      patch,
      userId,
    );
    if (!saved) notFound("Saved look not found");
    res.json({ saved });
  }),
);
router.delete(
  "/:id",
  route((req, res) => {
    if (!demoStore.remove("saved_looks", [req.params.id], userId))
      notFound("Saved look not found");
    res.json({ ok: true });
  }),
);
export default router;
