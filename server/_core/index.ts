import "dotenv/config";
import express from "express";
import { createServer } from "http";
import crypto from "crypto";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerOAuthRoutes } from "./oauth";
import { publicPlatformScript } from "./publicConfig";
import { ENV } from "./env";
import { appRouter } from "../routers";
import { createContext } from "./context";
import { serveStatic, setupVite } from "./vite";
import { addGameCode, consumeGameCode, countAvailableCodes, listAvailableCodes, getActiveGameAsset, setActiveGameAsset } from "../db";

const ADMIN_COOKIE = "blockkey_admin";
const ADMIN_PASSWORD = process.env.BLOCKKEY_ADMIN_PASSWORD || "Hh01477410";
const DOWNLOAD_URL = process.env.GAME_DOWNLOAD_URL || "https://www.minecraft.net/en-us/download";
const MAX_APK_BYTES = 500 * 1024 * 1024;
const ADMIN_SESSION_SECRET = process.env.MANUS_JWT_SECRET || ADMIN_PASSWORD;
const normalizeCode = (value: string) => value.trim().replace(/\s+/g, "").toUpperCase();
const normalizeDownloadName = (value: string) => { const base = value.split(/[\\/]/).pop() || "minecraft-26-70.apk"; const withoutZip = base.toLowerCase().endsWith(".apk.zip") ? base.slice(0, -4) : base.toLowerCase().endsWith(".zip") ? `${base.slice(0, -4)}.apk` : base; const safe = withoutZip.replace(/[^a-zA-Z0-9._-]/g, "-"); return safe.toLowerCase().endsWith(".apk") ? safe : `${safe}.apk`; };
const safeEqual = (a: string, b: string) => { const aa = Buffer.from(a); const bb = Buffer.from(b); return aa.length === bb.length && crypto.timingSafeEqual(aa, bb); };
const signAdminSession = (issuedAt: number) => { const payload = `${issuedAt}`; const signature = crypto.createHmac("sha256", ADMIN_SESSION_SECRET).update(payload).digest("hex"); return `${payload}.${signature}`; };
const isAdmin = (req: express.Request) => { const token = req.cookies?.[ADMIN_COOKIE] || ""; const [issuedAtText, signature] = token.split("."); const issuedAt = Number(issuedAtText); if (!Number.isSafeInteger(issuedAt) || !signature || Date.now() - issuedAt > 12 * 60 * 60 * 1000 || issuedAt > Date.now() + 60_000) return false; return safeEqual(signature, crypto.createHmac("sha256", ADMIN_SESSION_SECRET).update(issuedAtText).digest("hex")); };
async function storageRequest(path: string, init?: RequestInit) {
  if (!ENV.forgeApiUrl || !ENV.forgeApiKey) throw new Error("Storage service is not configured");
  const response = await fetch(`${ENV.forgeApiUrl}${path}`, { ...init, headers: { ...(init?.headers || {}), Authorization: `Bearer ${ENV.forgeApiKey}` } });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Storage request failed");
  return data as { url?: string };
}

export async function createApp({ staticFiles = true } = {}) {
  const app = express(); const server = createServer(app);
  app.use(express.json({ limit: "50mb" })); app.use(express.urlencoded({ limit: "50mb", extended: true }));
  app.use((req, _res, next) => { const cookie = req.headers.cookie || ""; (req as any).cookies = Object.fromEntries(cookie.split(';').filter(Boolean).map(v => { const [k,...rest] = v.trim().split('='); return [k, decodeURIComponent(rest.join('='))]; })); next(); });
  app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
  app.get("/api/platform/config.js", (_req, res) => { res.set("Cache-Control", "no-store").type("application/javascript").send(publicPlatformScript()); });

  app.get("/api/store/status", async (_req, res) => { try { res.json({ available: await countAvailableCodes() }); } catch { res.status(503).json({ error: "تعذر الاتصال بقاعدة البيانات" }); } });
  app.post("/api/store/redeem", async (req, res) => {
    const code = typeof req.body?.code === "string" ? normalizeCode(req.body.code) : "";
    if (!code || code.length < 6) return res.status(400).json({ error: "اكتب كود شراء صحيحًا" });
    try {
      const asset = await getActiveGameAsset();
      if (!asset) return res.status(503).json({ error: "ملف APK غير مرفوع حاليًا، تواصل مع المتجر" });
      const signed = await storageRequest(`/v1/storage/presign/get?path=${encodeURIComponent(asset.objectKey)}&expires=300`);
      if (!signed.url) throw new Error("No download URL");
      const consumed = await consumeGameCode(code);
      if (!consumed) return res.status(404).json({ error: "كود الشراء غير صالح أو تم استخدامه من قبل" });
      res.setHeader("Cache-Control", "no-store");
      return res.json({ ok: true, downloadUrl: signed.url, fileName: asset.fileName });
    } catch (error) {
      console.error("[Download]", error);
      return res.status(503).json({ error: "ملف التنزيل غير جاهز حاليًا، تواصل مع المتجر" });
    }
  });

  app.post("/api/admin/login", (req, res) => { const password = typeof req.body?.password === "string" ? req.body.password : ""; if (!safeEqual(password, ADMIN_PASSWORD)) return res.status(401).json({ error: "كلمة المرور غير صحيحة" }); const token = signAdminSession(Date.now()); const secure = process.env.VERCEL ? "; Secure" : ""; res.setHeader("Set-Cookie", `${ADMIN_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=43200${secure}`); res.json({ ok: true }); });
  app.post("/api/admin/logout", (_req, res) => { const secure = process.env.VERCEL ? "; Secure" : ""; res.setHeader("Set-Cookie", `${ADMIN_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`); res.json({ ok: true }); });
  app.get("/api/admin/codes", async (req, res) => { if (!isAdmin(req)) return res.status(401).json({ error: "غير مصرح" }); res.json({ codes: await listAvailableCodes() }); });
  app.get("/api/admin/apk", async (req, res) => { if (!isAdmin(req)) return res.status(401).json({ error: "غير مصرح" }); const asset = await getActiveGameAsset(); res.json({ asset: asset ? { fileName: asset.fileName, fileSize: asset.fileSize, contentType: asset.contentType, createdAt: asset.createdAt } : null }); });
  app.post("/api/admin/apk/presign", async (req, res) => {
    if (!isAdmin(req)) return res.status(401).json({ error: "غير مصرح" });
    const fileName = typeof req.body?.fileName === "string" ? req.body.fileName : "";
    const fileSize = Number(req.body?.fileSize);
    const contentType = typeof req.body?.contentType === "string" ? req.body.contentType : "";
    if ((!fileName.toLowerCase().endsWith(".apk") && !fileName.toLowerCase().endsWith(".zip")) || !["application/vnd.android.package-archive", "application/zip", "application/octet-stream", ""].includes(contentType) || !Number.isInteger(fileSize) || fileSize < 1 || fileSize > MAX_APK_BYTES) return res.status(400).json({ error: "اختر ملف APK أو ZIP صحيحًا أقل من 500 ميجابايت" });
    const downloadName = normalizeDownloadName(fileName);
    const objectKey = `private/game-apk/${crypto.randomBytes(12).toString("hex")}`;
    try { const data = await storageRequest(`/v1/storage/presign/put?path=${encodeURIComponent(objectKey)}`); if (!data.url) throw new Error("No upload URL"); res.json({ uploadUrl: data.url, objectKey, fileName: downloadName, fileSize, contentType: "application/vnd.android.package-archive" }); } catch (error) { console.error("[APK presign]", error); res.status(503).json({ error: "تعذر تجهيز رفع الملف" }); }
  });
  app.post("/api/admin/apk/finalize", async (req, res) => { if (!isAdmin(req)) return res.status(401).json({ error: "غير مصرح" }); const objectKey = typeof req.body?.objectKey === "string" ? req.body.objectKey : ""; const fileName = normalizeDownloadName(typeof req.body?.fileName === "string" ? req.body.fileName : "minecraft-26-70.apk"); const fileSize = Number(req.body?.fileSize); const contentType = typeof req.body?.contentType === "string" ? req.body.contentType : "application/vnd.android.package-archive"; if (!/^private\/game-apk\/[a-f0-9]{24}$/.test(objectKey)) return res.status(400).json({ error: "مسار الملف غير صحيح" }); try { const asset = await setActiveGameAsset({ objectKey, fileName, fileSize, contentType }); res.json({ ok: true, asset: asset ? { fileName: asset.fileName, fileSize: asset.fileSize, contentType: asset.contentType, createdAt: asset.createdAt } : null }); } catch { res.status(503).json({ error: "تعذر حفظ بيانات الملف" }); } });
  app.post("/api/admin/codes", async (req, res) => { if (!isAdmin(req)) return res.status(401).json({ error: "غير مصرح" }); const code = typeof req.body?.code === "string" ? normalizeCode(req.body.code) : ""; if (code.length < 6) return res.status(400).json({ error: "كود الشراء قصير جدًا" }); try { await addGameCode(code); res.json({ ok: true }); } catch { res.status(409).json({ error: "الكود موجود بالفعل" }); } });

  registerOAuthRoutes(app);
  app.use("/api/trpc", createExpressMiddleware({ router: appRouter, createContext }));
  if (staticFiles) { if (process.env.NODE_ENV === "development") await setupVite(app, server); else serveStatic(app); }
  return app;
}

if (!process.env.VERCEL) {
  createApp().then(app => {
    const port = Number(process.env.PORT || "3000"); if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Invalid PORT");
    const server = createServer(app);
    server.on("error", error => { console.error("Server failed:", error.message); process.exit(1); }); server.listen(port, "0.0.0.0", () => console.log(`Server listening on port ${port}`));
  }).catch(error => { console.error(error); process.exit(1); });
}
