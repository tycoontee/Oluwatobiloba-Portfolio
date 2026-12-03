import { Router } from "express";
import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import multer from "multer";
import { requireAdmin } from "../middleware/auth";
import { uploadDir } from "./upload";

const router = Router();
const resumePath = path.join(uploadDir, "resume.pdf");
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, callback) => {
    if (file.mimetype !== "application/pdf" || path.extname(file.originalname).toLowerCase() !== ".pdf") {
      return callback(new Error("Upload a PDF file"));
    }
    callback(null, true);
  },
});

router.get("/", async (_req, res) => {
  try {
    await fs.access(resumePath);
    res.json({ available: true, url: "/uploads/resume.pdf" });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return res.json({ available: false, url: null });
    }
    throw error;
  }
});

router.post("/", requireAdmin, (req, res, next) => {
  upload.single("resume")(req, res, (error) => {
    if (error) return res.status(400).json({ error: error.message });
    if (!req.file) return res.status(400).json({ error: "Choose a PDF CV to upload" });
    if (req.file.buffer.subarray(0, 5).toString("ascii") !== "%PDF-") {
      return res.status(400).json({ error: "The uploaded file is not a valid PDF" });
    }

    const temporaryPath = path.join(uploadDir, `${crypto.randomBytes(12).toString("hex")}.pdf.tmp`);
    fs.writeFile(temporaryPath, req.file.buffer)
      .then(() => fs.copyFile(temporaryPath, resumePath))
      .then(() => fs.unlink(temporaryPath))
      .then(() => res.status(201).json({ available: true, url: "/uploads/resume.pdf" }))
      .catch((saveError: Error) => {
        fs.unlink(temporaryPath).catch((cleanupError) => console.error("Failed to clean up temporary CV upload", cleanupError));
        next(saveError);
      });
  });
});

router.delete("/", requireAdmin, async (_req, res, next) => {
  try {
    await fs.unlink(resumePath);
    res.status(204).end();
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return res.status(404).json({ error: "No CV has been uploaded" });
    }
    next(error);
  }
});

export default router;
