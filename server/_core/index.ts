import "dotenv/config";
import express from "express";
import { createServer } from "http";
import crypto from "crypto";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerOAuthRoutes } from "./oauth";
import { publicPlatformScript } from "./publicConfig";
import { appRouter } from "../routers";
import { createContext } from "./context";
import { serveStatic, setupVite } from "./vite";
import { addGameCode, consumeGameCode, countAvailableCodes, listAvailableCodes } from "../db";

const ADMIN_COOKIE = "blockkey_admin";
const ADMIN_PASSWORD = process.env.BLOCKKEY_ADMIN_PASSWORD || "Hh01477410";
const DOWNLOAD_URL = process.env.GAME_DOWNLOAD_URL || "https://www.minecraft.net/en-us/download";
const sessions = new Set<string>();
const normalizeCode = (value: string) => value.trim().replace(/\s+/g, "").toUpperCase();
const safeEqual = (a: string, b: string) => { const aa = Buffer.from(a); const bb = Buffer.from(b); return aa.length === bb.length && crypto.timingSafeEqual(aa, bb); };
const isAdmin = (req: express.Request) => { const token = req.cookies?.[ADMIN_COOKIE]; return Boolean(token && sessions.has(token)); };

async function startServer() {
  const app = express(); const server = createServer(app);
  app.use(express.json({ limit: "50mb" })); app.use(express.urlencoded({ limit: "50mb", extended: true }));
  app.use((req, _res, next) => { const cookie = req.headers.cookie || ""; (req as any).cookies = Object.fromEntries(cookie.split(';').filter(Boolean).map(v => { const [k,...rest] = v.trim().split('='); return [k, decodeURIComponent(rest.join('='))]; })); next(); });
  app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
  app.get("/api/platform/config.js", (_req, res) => { res.set("Cache-Control", "no-store").type("application/javascript").send(publicPlatformScript()); });

  app.get("/api/store/status", async (_req, res) => { try { res.json({ available: await countAvailableCodes() }); } catch { res.status(503).json({ error: "تعذر الاتصال بقاعدة البيانات" }); } });
  app.post("/api/store/redeem", async (req, res) => { const code = typeof req.body?.code === "string" ? normalizeCode(req.body.code) : ""; if (!code || code.length < 6) return res.status(400).json({ error: "اكتب كودًا صحيحًا" }); try { const consumed = await consumeGameCode(code); if (!consumed) return res.status(404).json({ error: "كود الشراء غير صالح أو تم استخدامه من قبل" }); return res.json({ ok: true, downloadUrl: DOWNLOAD_URL }); } catch { return res.status(503).json({ error: "الخدمة غير متاحة مؤقتًا" }); } });

  app.post("/api/admin/login", (req, res) => { const password = typeof req.body?.password === "string" ? req.body.password : ""; if (!safeEqual(password, ADMIN_PASSWORD)) return res.status(401).json({ error: "كلمة المرور غير صحيحة" }); const token = crypto.randomBytes(24).toString("hex"); sessions.add(token); res.setHeader("Set-Cookie", `${ADMIN_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=43200`); res.json({ ok: true }); });
  app.post("/api/admin/logout", (req, res) => { const token = req.cookies?.[ADMIN_COOKIE]; if (token) sessions.delete(token); res.setHeader("Set-Cookie", `${ADMIN_COOKIE}=; Path=/; HttpOnly; Max-Age=0`); res.json({ ok: true }); });
  app.get("/api/admin/codes", async (req, res) => { if (!isAdmin(req)) return res.status(401).json({ error: "غير مصرح" }); res.json({ codes: await listAvailableCodes() }); });
  app.post("/api/admin/codes", async (req, res) => { if (!isAdmin(req)) return res.status(401).json({ error: "غير مصرح" }); const code = typeof req.body?.code === "string" ? normalizeCode(req.body.code) : ""; if (code.length < 6) return res.status(400).json({ error: "كود الشراء قصير جدًا" }); try { await addGameCode(code); res.json({ ok: true }); } catch { res.status(409).json({ error: "الكود موجود بالفعل" }); } });

  registerOAuthRoutes(app);
  app.use("/api/trpc", createExpressMiddleware({ router: appRouter, createContext }));
  if (process.env.NODE_ENV === "development") await setupVite(app, server); else serveStatic(app);
  const port = Number(process.env.PORT || "3000"); if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Invalid PORT");
  server.on("error", error => { console.error("Server failed:", error.message); process.exit(1); }); server.listen(port, "0.0.0.0", () => console.log(`Server listening on port ${port}`));
}
startServer().catch(error => { console.error(error); process.exit(1); });
