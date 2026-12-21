import { and, eq, gt, isNull } from "drizzle-orm";
import { cookies } from "next/headers";
import { getDb } from "@/db";
import { mcpTokens, sessions, users } from "@/db/schema";
import { hashToken } from "@/domain/auth";
import { DomainError, type Diet, type UserProfile } from "@/domain/types";

export const SESSION_COOKIE_NAME = "twiggy_session";

function rowToProfile(row: typeof users.$inferSelect): UserProfile {
  return {
    id: row.id,
    email: row.email,
    diet: row.diet as Diet,
    allergens: row.allergens,
    city: row.city,
    budgetRupees: row.budgetRupees,
    addressLabel: row.addressLabel,
    addressLat: row.addressLat,
    addressLng: row.addressLng,
    isEval: row.isEval,
  };
}

export async function getUserFromBearerToken(rawToken: string): Promise<UserProfile | null> {
  const token = rawToken.trim();
  if (!token) return null;
  const tokenHash = hashToken(token);
  const db = getDb();

  const rows = await db
    .select({ user: users })
    .from(mcpTokens)
    .innerJoin(users, eq(mcpTokens.userId, users.id))
    .where(and(eq(mcpTokens.tokenHash, tokenHash), isNull(mcpTokens.revokedAt)))
    .limit(1);

  return rows[0] ? rowToProfile(rows[0].user) : null;
}

export async function getUserFromRequestBearer(req: Request): Promise<UserProfile | null> {
  const authHeader = req.headers.get("authorization");
  if (!authHeader) return null;
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match) return null;
  return getUserFromBearerToken(match[1]);
}

export async function getUserFromSessionCookie(): Promise<UserProfile | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!raw) return null;
  const tokenHash = hashToken(raw);
  const db = getDb();

  const rows = await db
    .select({ user: users })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(and(eq(sessions.tokenHash, tokenHash), gt(sessions.expiresAt, new Date())))
    .limit(1);

  return rows[0] ? rowToProfile(rows[0].user) : null;
}

export async function requireUserFromRequestOrCookie(req: Request): Promise<UserProfile> {
  const bearer = await getUserFromRequestBearer(req);
  if (bearer) return bearer;
  const session = await getUserFromSessionCookie();
  if (session) return session;
  throw new DomainError(
    "UNAUTHORIZED",
    "Authentication required.",
    "Pass an Authorization: Bearer <token> header or sign in first.",
    401
  );
}
