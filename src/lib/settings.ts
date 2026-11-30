import { randomBytes } from "crypto";
import { prisma } from "./db";

export async function getSetting(key: string): Promise<string | null> {
  return (await prisma.setting.findUnique({ where: { key } }))?.value ?? null;
}

export async function setSetting(key: string, value: string) {
  await prisma.setting.upsert({ where: { key }, create: { key, value }, update: { value } });
}

let secretPromise: Promise<string> | null = null;

/** AUTH_SECRET from env, otherwise a random secret generated once and kept in the database. */
export function authSecret(): Promise<string> {
  if (process.env.AUTH_SECRET) return Promise.resolve(process.env.AUTH_SECRET);
  secretPromise ??= (async () => {
    const existing = await getSetting("auth_secret");
    if (existing) return existing;
    const fresh = randomBytes(32).toString("base64");
    await prisma.setting.upsert({ where: { key: "auth_secret" }, create: { key: "auth_secret", value: fresh }, update: {} });
    return (await getSetting("auth_secret"))!;
  })();
  return secretPromise;
}
