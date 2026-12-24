import { Router } from "express";
import { route, text } from "../lib/validation.js";
import { getContext } from "../services/localContext.js";
const router = Router();
router.get(
  "/",
  route((req, res) => {
    let history = getContext().history;
    const q = text(req.query.q, "Search", 100, "").toLowerCase(),
      type = text(req.query.type, "History type", 30, "");
    if (type) history = history.filter((h) => h.type === type);
    if (q)
      history = history.filter((h) =>
        JSON.stringify(h).toLowerCase().includes(q),
      );
    res.json({ history });
  }),
);
export default router;
