import type { NextFunction, Request, Response } from "express";
import { requireAdmin } from "./supabaseAdmin.js";

export type AuthedRequest = Request & { userId?: string };

/**
 * Verifies the Supabase access token sent by the browser and puts the user id
 * on the request. Every repository route is scoped to that id.
 */
export async function requireUser(
  req: AuthedRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const header = req.headers.authorization ?? "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : "";
    if (!token) {
      res.status(401).json({ error: "Sign in to continue." });
      return;
    }
    const supabase = requireAdmin();
    const { data, error } = await supabase.auth.getUser(token);
    if (error || !data.user) {
      res.status(401).json({ error: "Your session has expired. Sign in again." });
      return;
    }
    req.userId = data.user.id;
    next();
  } catch (err) {
    next(err);
  }
}
