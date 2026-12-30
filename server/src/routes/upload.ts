import { Router } from "express";
import multer from "multer";
import path from "node:path";
import crypto from "node:crypto";
import fs from "node:fs";
import { requireAdmin } from "../middleware/auth";

export const uploadDir = path.resolve(process.env.UPLOAD_DIR ?? "uploads");
fs.mkdirSync(uploadDir, { recursive: true });

const allowed: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
};

const allowedMedia: Record<string, string> = {
  ...allowed,
  "video/mp4": ".mp4",
  "video/webm": ".webm",
};

const upload = multer({
  storage: multer.diskStorage({
    destination: uploadDir,
    filename: (_req, file, cb) => cb(null, `${Date.now()}-${crypto.randomBytes(4).toString("hex")}${allowed[file.mimetype]}`),
  }),
  limits: { fileSize: 3 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => (allowed[file.mimetype] ? cb(null, true) : cb(new Error("Upload a JPG, PNG, WebP or GIF image"))),
});

const mediaUpload = multer({
  storage: multer.diskStorage({
    destination: uploadDir,
    filename: (_req, file, cb) => cb(null, `${Date.now()}-${crypto.randomBytes(4).toString("hex")}${allowedMedia[file.mimetype]}`),
  }),
  limits: { fileSize: 20 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => (allowedMedia[file.mimetype] ? cb(null, true) : cb(new Error("Upload a JPG, PNG, WebP, GIF, MP4 or WebM file"))),
});

const router = Router();

router.post("/", requireAdmin, (req, res) => {
  upload.single("image")(req, res, (err) => {
    if (err) return res.status(400).json({ error: err.message });
    if (!req.file) return res.status(400).json({ error: "Choose an image to upload" });
    res.status(201).json({ url: `/uploads/${req.file.filename}` });
  });
});

router.post("/media", requireAdmin, (req, res) => {
  mediaUpload.single("media")(req, res, (err) => {
    if (err) return res.status(400).json({ error: err.message });
    if (!req.file) return res.status(400).json({ error: "Choose an image or video" });
    const type = req.file.mimetype.startsWith("video/") ? "video" : "image";
    res.status(201).json({ url: `/uploads/${req.file.filename}`, type });
  });
});

export default router;
