import { Router } from "express";
import multer from "multer";
import path from "node:path";
import crypto from "node:crypto";
import fs from "node:fs";
import { v2 as cloudinary } from "cloudinary";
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

const cloudinaryConfigured = Boolean(
  process.env.CLOUDINARY_CLOUD_NAME &&
  process.env.CLOUDINARY_API_KEY &&
  process.env.CLOUDINARY_API_SECRET,
);

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

function uploadToCloudinary(file: Express.Multer.File): Promise<string> {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: "portfolio",
        resource_type: file.mimetype.startsWith("video/") ? "video" : "image",
        type: "upload",
      },
      (error, result) => {
        if (error || !result?.secure_url) return reject(error ?? new Error("Upload failed"));
        resolve(result.secure_url);
      },
    );
    stream.end(file.buffer);
  });
}

async function saveUploadedFile(file: Express.Multer.File) {
  if (cloudinaryConfigured) {
    try {
      return await uploadToCloudinary(file);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(message.includes("api_key") ? "Cloudinary credentials are missing or invalid. Check CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET." : message);
    }
  }
  const extension = allowedMedia[file.mimetype];
  const filename = `${Date.now()}-${crypto.randomBytes(4).toString("hex")}${extension}`;
  await fs.promises.writeFile(path.join(uploadDir, filename), file.buffer);
  return `/uploads/${filename}`;
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 3 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => (allowed[file.mimetype] ? cb(null, true) : cb(new Error("Upload a JPG, PNG, WebP or GIF image"))),
});

const mediaUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => (allowedMedia[file.mimetype] ? cb(null, true) : cb(new Error("Upload a JPG, PNG, WebP, GIF, MP4 or WebM file"))),
});

const router = Router();

router.post("/", requireAdmin, (req, res) => {
  upload.single("image")(req, res, async (err) => {
    if (err) return res.status(400).json({ error: err.message });
    if (!req.file) return res.status(400).json({ error: "Choose an image to upload" });
    try {
      res.status(201).json({ url: await saveUploadedFile(req.file) });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : "Upload failed" });
    }
  });
});

router.post("/media", requireAdmin, (req, res) => {
  mediaUpload.single("media")(req, res, async (err) => {
    if (err) return res.status(400).json({ error: err.message });
    if (!req.file) return res.status(400).json({ error: "Choose an image or video" });
    try {
      const url = await saveUploadedFile(req.file);
      const type = req.file.mimetype.startsWith("video/") ? "video" : "image";
      res.status(201).json({ url, type });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : "Upload failed" });
    }
  });
});

export default router;
