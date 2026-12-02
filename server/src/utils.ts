import type { ZodError } from "zod";

export const toId = (value: string): number | null => {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : null;
};

export const firstError = (error: ZodError): string => error.issues[0]?.message ?? "Invalid data";

export const isNotFound = (error: unknown): boolean => (error as { code?: string })?.code === "P2025";

export const isValidDate = (v: string): boolean => !Number.isNaN(Date.parse(v));
