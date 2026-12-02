import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import rateLimit from "express-rate-limit";
import { z } from "zod";

const router = Router();
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10 });
const adminHash = bcrypt.hashSync(process.env.ADMIN_PASSWORD ?? "", 10);

const loginSchema = z.object({ email: z.string().email(), password: z.string().min(1) });

router.post("/login", limiter, (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Enter your email and password" });

  const { email, password } = parsed.data;
  const ok = email.toLowerCase() === process.env.ADMIN_EMAIL?.toLowerCase() && bcrypt.compareSync(password, adminHash);
  if (!ok) return res.status(401).json({ error: "Email or password is incorrect" });

  const token = jwt.sign({ role: "admin" }, process.env.JWT_SECRET!, { expiresIn: "7d" });
  res.json({ token });
});

export default router;
