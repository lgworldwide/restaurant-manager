import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { userAccounts, users } from "../drizzle/schema";
import type { UserAccount, User } from "../drizzle/schema";
import { getDb } from "./db";
import { sdk } from "./_core/sdk";

const SALT_ROUNDS = 10;
const LOCAL_PREFIX = "local:";

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, SALT_ROUNDS);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

/**
 * Look up a user_account by username.
 */
export async function getAccountByUsername(username: string): Promise<UserAccount | null> {
  const db = await getDb();
  if (!db) return null;
  const rows = await db
    .select()
    .from(userAccounts)
    .where(eq(userAccounts.username, username))
    .limit(1);
  return rows[0] ?? null;
}

/**
 * Authenticate with username + password.
 * Returns { account, user, sessionToken } on success, or throws.
 */
export async function loginWithPassword(
  username: string,
  password: string
): Promise<{ account: UserAccount; user: User; sessionToken: string }> {
  const account = await getAccountByUsername(username);
  if (!account) {
    throw new Error("Invalid username or password");
  }
  if (!account.isActive) {
    throw new Error("Account is deactivated");
  }

  const valid = await verifyPassword(password, account.passwordHash);
  if (!valid) {
    throw new Error("Invalid username or password");
  }

  // Ensure a corresponding row exists in the `users` table
  const openId = `${LOCAL_PREFIX}${username}`;
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  let userRows = await db
    .select()
    .from(users)
    .where(eq(users.openId, openId))
    .limit(1);

  if (userRows.length === 0) {
    // Create the user row
    await db.insert(users).values({
      openId,
      name: account.displayName,
      role: account.role as any,
      restaurantSlug: account.restaurantSlug,
      employeeId: account.employeeId,
      loginMethod: "password",
      lastSignedIn: new Date(),
    });
    userRows = await db
      .select()
      .from(users)
      .where(eq(users.openId, openId))
      .limit(1);
  } else {
    // Update role/restaurant/employee in case they changed
    await db
      .update(users)
      .set({
        name: account.displayName,
        role: account.role as any,
        restaurantSlug: account.restaurantSlug,
        employeeId: account.employeeId,
        lastSignedIn: new Date(),
      })
      .where(eq(users.openId, openId));
  }

  const user = userRows[0];
  if (!user) throw new Error("Failed to create user session");

  // Sign a JWT session token using the same SDK method
  const sessionToken = await sdk.createSessionToken(openId, {
    name: account.displayName,
    expiresInMs: 1000 * 60 * 60 * 24 * 365, // 1 year
  });

  return { account, user, sessionToken };
}

/**
 * Create a new user account (for seeding or admin use).
 */
export async function createAccount(data: {
  username: string;
  password: string;
  role: string;
  displayName: string;
  restaurantSlug?: string | null;
  employeeId?: number | null;
}): Promise<UserAccount> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const passwordHash = await hashPassword(data.password);

  // Upsert: if username exists, update; otherwise insert
  const existing = await getAccountByUsername(data.username);
  if (existing) {
    await db
      .update(userAccounts)
      .set({
        passwordHash,
        role: data.role,
        displayName: data.displayName,
        restaurantSlug: data.restaurantSlug ?? null,
        employeeId: data.employeeId ?? null,
      })
      .where(eq(userAccounts.username, data.username));
    const updated = await getAccountByUsername(data.username);
    return updated!;
  }

  await db.insert(userAccounts).values({
    username: data.username,
    passwordHash,
    role: data.role,
    displayName: data.displayName,
    restaurantSlug: data.restaurantSlug ?? null,
    employeeId: data.employeeId ?? null,
    isActive: true,
  });

  const created = await getAccountByUsername(data.username);
  return created!;
}

/**
 * List all accounts (for admin management).
 */
export async function listAccounts(): Promise<UserAccount[]> {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(userAccounts);
}

/**
 * Update an account's password.
 */
export async function updateAccountPassword(username: string, newPassword: string): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const passwordHash = await hashPassword(newPassword);
  await db
    .update(userAccounts)
    .set({ passwordHash })
    .where(eq(userAccounts.username, username));
}

/**
 * Toggle account active status.
 */
export async function setAccountActive(username: string, isActive: boolean): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db
    .update(userAccounts)
    .set({ isActive })
    .where(eq(userAccounts.username, username));
}
