import "dotenv/config";
import "express-async-errors";
import express, { type NextFunction, type Request, type Response } from "express";
import cors from "cors";
import helmet from "helmet";
import fs from "node:fs";
import path from "node:path";
import authRoutes from "./routes/auth";
import skillRoutes from "./routes/skills";
import categoryRoutes from "./routes/categories";
import industryRoutes from "./routes/industries";
import companyRoutes from "./routes/companies";
import resumeRoutes from "./routes/resume";
import projectRoutes from "./routes/projects";
import reviewRoutes from "./routes/reviews";
import analyticsRoutes from "./routes/analytics";
import uploadRoutes, { uploadDir } from "./routes/upload";

for (const key of ["JWT_SECRET", "ADMIN_EMAIL", "ADMIN_PASSWORD"]) {
  if (!process.env[key]) {
    console.error(`Missing ${key}. Copy server/.env.example to server/.env and fill it in.`);
    process.exit(1);
  }
}

fs.mkdirSync(uploadDir, { recursive: true });

const app = express();
app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
const allowedOrigin = process.env.CLIENT_ORIGIN?.trim().replace(/\/+$/, "");
const developmentOrigins = new Set(["http://localhost:5173", "http://127.0.0.1:5173"]);
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) {
        return callback(null, true);
      }
      const normalizedOrigin = origin.replace(/\/+$/, "");
      if (!allowedOrigin || normalizedOrigin === allowedOrigin || developmentOrigins.has(normalizedOrigin)) {
        return callback(null, true);
      }
      callback(new Error("Origin is not allowed"));
    },
  }),
);
app.use(express.json({ limit: "100kb" }));
app.use("/uploads", express.static(uploadDir));

app.get("/api/health", (_req, res) => res.json({ ok: true }));
app.use("/api/auth", authRoutes);
app.use("/api/skills", skillRoutes);
app.use("/api/categories", categoryRoutes);
app.use("/api/industries", industryRoutes);
app.use("/api/companies", companyRoutes);
app.use("/api/resume", resumeRoutes);
app.use("/api/projects", projectRoutes);
app.use("/api/reviews", reviewRoutes);
app.use("/api/analytics", analyticsRoutes);
app.use("/api/upload", uploadRoutes);

const clientDist = path.resolve("../client/dist");
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get("*", (req, res, next) => {
    if (req.path.startsWith("/api/")) return next();
    res.sendFile(path.join(clientDist, "index.html"));
  });
}

app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error(err);
  res.status(500).json({ error: err.message || "Something went wrong on the server" });
});

// Export Express app for Vercel
export default app;

// Start local server only during local development
if (!process.env.VERCEL) {
  const port = Number(process.env.PORT ?? 4000);

  app.listen(port, () => {
    console.log(`API running on http://localhost:${port}`);
  });
}