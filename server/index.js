import "./loadEnv.js";
import express from "express";
import cors from "cors";
import path from "node:path";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import outfitRoutes from "./routes/outfits.js";
import chatRoutes from "./routes/chat.js";
import historyRoutes from "./routes/history.js";
import savedRoutes from "./routes/saved.js";
import userRoutes from "./routes/user.js";
import wardrobeRoutes from "./routes/wardrobe.js";
import weatherRoutes from "./routes/weather.js";

const app = express();
const PORT = Number(process.env.PORT || 3001);
if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535)
  throw new Error("Invalid PORT");
const frontend = fileURLToPath(new URL("../dist/", import.meta.url));
const allowedHosts = new Set(["127.0.0.1", "localhost"]);
const allowedOrigins = new Set([
  "http://127.0.0.1:5173",
  "http://localhost:5173",
  `http://127.0.0.1:${PORT}`,
  `http://localhost:${PORT}`,
]);

// Block cross-site browser access (including DNS rebinding) to the unauthenticated local demo.
app.disable("x-powered-by");
// Local profile, wardrobe and history responses must not survive a reset in HTTP caches.
app.use("/api", (_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});
app.use((req, res, next) => {
  if (
    !allowedHosts.has(req.hostname) ||
    req.get("Sec-Fetch-Site") === "cross-site" ||
    (req.get("Origin") && !allowedOrigins.has(req.get("Origin")))
  ) {
    return res.status(403).json({ error: "Local demo access only" });
  }
  next();
});
app.use(cors({ origin: [...allowedOrigins] }));
app.use((_req, res, next) => {
  res.set("X-Content-Type-Options", "nosniff");
  res.set("Referrer-Policy", "no-referrer");
  res.set("X-Frame-Options", "DENY");
  res.set("Permissions-Policy", "camera=(self), microphone=(), geolocation=()");
  res.set(
    "Content-Security-Policy",
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'self'",
  );
  next();
});
app.use(express.json({ limit: "1mb" }));
app.use("/api/wardrobe", wardrobeRoutes);
app.use("/api/outfits", outfitRoutes);
app.use("/api/chat", chatRoutes);
app.use("/api/history", historyRoutes);
app.use("/api/saved", savedRoutes);
app.use("/api/user", userRoutes);
app.use("/api/weather", weatherRoutes);
app.get("/api/health", (_req, res) => {
  res.json({
    status: "ok",
    service: "OUTFYT API",
    mode: "local-demo",
    frontend: existsSync(path.join(frontend, "index.html")),
  });
});
app.use("/api", (_req, res) =>
  res.status(404).json({ error: "Unknown API route" }),
);
if (existsSync(path.join(frontend, "index.html"))) {
  app.use(express.static(frontend));
  app.get("*", (_req, res) => res.sendFile(path.join(frontend, "index.html")));
} else {
  app.get("/", (_req, res) =>
    res
      .status(503)
      .json({
        error: "Build the frontend with npm run build or use npm run dev:all.",
      }),
  );
}
app.use((error, _req, res, _next) => {
  const status =
    Number.isInteger(error.status) && error.status >= 400 && error.status < 500
      ? error.status
      : 500;
  res
    .status(status)
    .json({
      error:
        status === 500
          ? "Local operation failed; check the data directory and storage limit."
          : error.message,
    });
});
const server = app.listen(PORT, "127.0.0.1", () => {
  console.log(`OUTFYT local demo API listening on 127.0.0.1:${PORT}`);
});

function shutdown() {
  server.close(() => process.exit(0));
  setTimeout(() => {
    server.closeAllConnections();
    process.exit(0);
  }, 5000).unref();
}
process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);
