import { Router } from "express";
import { getUserName, setUserName } from "../db.js";

function formatName(value) {
  return value
    .trim()
    .split(/\s+/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(" ");
}

export function createProfileRouter(io) {
  const router = Router();

  router.get("/", (_req, res) => {
    res.json({ data: { name: getUserName() } });
  });

  router.put("/", (req, res) => {
    const raw = req.body?.name?.trim();

    if (!raw) {
      return res.status(422).json({
        error: { message: "Name is required", details: { name: ["can't be blank"] } },
      });
    }

    const name = formatName(raw);
    setUserName(name);
    io.emit("profile:updated", { data: { name } });

    res.json({ data: { name } });
  });

  return router;
}
