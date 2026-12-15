import { and, desc, eq, isNull } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import { InsertUser, users, gameCodes, gameAssets } from "../drizzle/schema";
import { ENV } from './_core/env';

const IDLE_TIMEOUT_MS = 240_000;
const CONNECTION_LOST_CODES = new Set(["PROTOCOL_CONNECTION_LOST", "ECONNRESET", "EPIPE"]);
function isConnectionLost(error: unknown): boolean { const code = (error as { code?: unknown } | null)?.code; return typeof code === "string" && CONNECTION_LOST_CODES.has(code); }
function isReadStatement(query: unknown): boolean { const sql = typeof query === "string" ? query : (query as { sql?: unknown } | null)?.sql; return typeof sql === "string" && /^\s*(select|show)\b/i.test(sql); }
function createDb(uri: string) {
  const pool = mysql.createPool({ uri, connectionLimit: 10, maxIdle: 5, idleTimeout: IDLE_TIMEOUT_MS });
  for (const method of ["query", "execute"] as const) {
    const run = pool[method].bind(pool) as (...args: unknown[]) => Promise<unknown>;
    const runWithRetry = async (...args: unknown[]) => { try { return await run(...args); } catch (error) { if (!isReadStatement(args[0]) || !isConnectionLost(error)) throw error; return run(...args); } };
    Object.assign(pool, { [method]: runWithRetry });
  }
  return drizzle(pool);
}
let _db: ReturnType<typeof createDb> | null = null;
export async function getDb() { if (!_db && process.env.DATABASE_URL) { try { _db = createDb(process.env.DATABASE_URL); } catch (error) { console.warn("[Database] Failed to connect:", error); } } return _db; }

function buildUserWrite(user: InsertUser): { values: InsertUser; updateSet: Record<string, unknown> } {
  if (!user.openId) throw new Error("User openId is required for upsert");
  const values: InsertUser = { openId: user.openId }; const updateSet: Record<string, unknown> = {};
  (['name','email','loginMethod','teamRole'] as const).forEach(field => { if (user[field] !== undefined) { const value = user[field] ?? null; values[field] = value; updateSet[field] = value; } });
  if (user.lastSignedIn !== undefined) { values.lastSignedIn = user.lastSignedIn; updateSet.lastSignedIn = user.lastSignedIn; }
  if (user.role !== undefined) { values.role = user.role; updateSet.role = user.role; } else if (user.openId === ENV.ownerOpenId) { values.role = 'admin'; updateSet.role = 'admin'; }
  if (!values.lastSignedIn) values.lastSignedIn = new Date();
  if (!Object.keys(updateSet).length) updateSet.lastSignedIn = new Date();
  return { values, updateSet };
}
export async function upsertUser(user: InsertUser) { const db = await getDb(); if (!db) throw new Error("Database is not available"); const { values, updateSet } = buildUserWrite(user); await db.insert(users).values(values).onDuplicateKeyUpdate({ set: updateSet }); }
export async function createUserIfAbsent(user: InsertUser) { const db = await getDb(); if (!db) throw new Error("Database is not available"); try { await db.insert(users).values(buildUserWrite(user).values); return { inserted: true }; } catch (error) { if ((error as any)?.code === 'ER_DUP_ENTRY') return { inserted: false }; throw error; } }
export async function getUserByOpenId(openId: string) { const db = await getDb(); if (!db) return undefined; const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1); return result[0]; }
export async function updateUserTeamRole(openId: string, expectedRole: string | null, teamRole: string | null, lastSignedIn: Date) { const db = await getDb(); if (!db) throw new Error("Database is not available"); const result = await db.update(users).set({ teamRole, lastSignedIn }).where(and(eq(users.openId, openId), expectedRole === null ? isNull(users.teamRole) : eq(users.teamRole, expectedRole))); return { updated: (result as any)[0]?.affectedRows === 1 }; }

export async function listAvailableCodes() { const db = await getDb(); if (!db) return []; return db.select({ id: gameCodes.id, code: gameCodes.code, createdAt: gameCodes.createdAt }).from(gameCodes).where(eq(gameCodes.status, 'available')).limit(500); }
export async function countAvailableCodes() { const db = await getDb(); if (!db) return 0; const rows = await db.select({ id: gameCodes.id }).from(gameCodes).where(eq(gameCodes.status, 'available')).limit(5000); return rows.length; }
export async function addGameCode(code: string) { const db = await getDb(); if (!db) throw new Error("Database is not available"); await db.insert(gameCodes).values({ code, status: 'available' }); }
export async function consumeGameCode(code: string) { const db = await getDb(); if (!db) throw new Error("Database is not available"); const result = await db.update(gameCodes).set({ status: 'consumed', consumedAt: new Date() }).where(and(eq(gameCodes.code, code), eq(gameCodes.status, 'available'))); return (result as any)[0]?.affectedRows === 1; }

export async function getActiveGameAsset() {
  const db = await getDb();
  if (!db) return undefined;
  const rows = await db.select().from(gameAssets).orderBy(desc(gameAssets.createdAt)).limit(1);
  return rows[0];
}

export async function setActiveGameAsset(asset: { objectKey: string; fileName: string; fileSize: number; contentType: string }) {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  await db.insert(gameAssets).values(asset);
  return getActiveGameAsset();
}
