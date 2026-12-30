import { Router } from "express";
import { route, text, RequestError } from "../lib/validation.js";
import {
  fetchWeather,
  geocodeCity,
  reverseGeocode,
} from "../services/weather.js";

const router = Router();

router.get(
  "/",
  route(async (req, res) => {
    const city = text(req.query.city, "City", 100, "");
    const { lat, lon } = req.query;
    if (lat !== undefined || lon !== undefined) {
      const coordinate = (value, limit) => {
        if (
          typeof value !== "string" ||
          !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(value.trim()) ||
          !Number.isFinite(Number(value)) ||
          Math.abs(Number(value)) > limit
        )
          throw new RequestError("Invalid coordinates");
        return Number(value);
      };
      const latitude = coordinate(lat, 90);
      const longitude = coordinate(lon, 180);
      const cityName = city || (await reverseGeocode(latitude, longitude));
      const weather = await fetchWeather(cityName, latitude, longitude);
      return res.json({
        weather,
        geo: { name: cityName, lat: latitude, lon: longitude },
      });
    }
    if (!city)
      return res.status(400).json({ error: "City or coordinates required" });
    const geo = await geocodeCity(city);
    if (!geo)
      return res.json({
        weather: await fetchWeather(city),
        geo: { name: city },
      });
    const weather = await fetchWeather(geo.name, geo.lat, geo.lon);
    res.json({ weather, geo });
  }),
);

export default router;
