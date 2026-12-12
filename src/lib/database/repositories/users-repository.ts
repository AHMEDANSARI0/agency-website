import { randomBytes } from "node:crypto";
import type postgres from "postgres";
import type { SafeUser, UserRecord } from "@/types/auth";
import {
  readLocalSnapshot,
  toSafeUser,
  withAtomicKeyLock,
  writeLocalSnapshot,
} from "../local-snapshot";
import {
  dedupeInFlight,
  ensurePostgresBootstrapAdmin,
  inlineSafeIdLiteral,
  normalizePgIsoTimestamp,
  normalizePgNullableIsoTimestamp,
  runWithDbFallback,
} from "../runtime";

export const usersRepository = {
  async countUsers(): Promise<number> {
    return runWithDbFallback(
      async (sql) => {
        await ensurePostgresBootstrapAdmin(sql);
        const rows = await sql<{ cnt: number }[]>`
          SELECT count(*)::int AS cnt FROM users
        `;
        return rows[0]?.cnt ?? 0;
      },
      () => readLocalSnapshot().users.length
    );
  },

  async hasSuperAdmin(): Promise<boolean> {
    return runWithDbFallback(
      async (sql) => {
        await ensurePostgresBootstrapAdmin(sql);
        const rows = await sql<{ cnt: number }[]>`
          SELECT count(*)::int AS cnt FROM users WHERE role = 'SUPER_ADMIN'
        `;
        return (rows[0]?.cnt ?? 0) > 0;
      },
      () =>
        readLocalSnapshot().users.some((user) => user.role === "SUPER_ADMIN")
    );
  },

  async findUserById(id: string): Promise<UserRecord | null> {
    // Do not share a pre-revocation user read with a later authorization request.
    return runWithDbFallback(
        async (sql) => {
          await ensurePostgresBootstrapAdmin(sql);
          type UserRow = {
              id: string;
              email: string;
              name: string;
              role: UserRecord["role"];
              password_hash: string;
              is_active: boolean;
              must_change_password?: boolean;
              session_version?: number;
              password_changed_at?: unknown;
              recovery_token_hash?: string | null;
              recovery_expires_at?: unknown;
              created_at: unknown;
              updated_at: unknown;
              last_login_at: unknown;
            };
          // Phase 34: runs on every Admin request. Our ids (usr_<hex>) are inlined as a
          // validated literal → one network round trip instead of two (see inlineSafeIdLiteral).
          const idLiteral = inlineSafeIdLiteral(id);
          const rows: UserRow[] = idLiteral
            ? await sql.unsafe<UserRow[]>(`SELECT * FROM users WHERE id = ${idLiteral} LIMIT 1`)
            : await sql<UserRow[]>`SELECT * FROM users WHERE id = ${id} LIMIT 1`;
          if (!rows[0]) return null;
          const r = rows[0];
          return {
            id: r.id,
            email: r.email,
            name: r.name,
            role: r.role,
            passwordHash: r.password_hash,
            isActive: r.is_active,
            mustChangePassword: Boolean(r.must_change_password),
            sessionVersion: r.session_version ?? 1,
            passwordChangedAt: normalizePgNullableIsoTimestamp(
              r.password_changed_at
            ),
            recoveryTokenHash: r.recovery_token_hash ?? null,
            recoveryExpiresAt: normalizePgNullableIsoTimestamp(
              r.recovery_expires_at
            ),
            createdAt: normalizePgIsoTimestamp(r.created_at),
            updatedAt: normalizePgIsoTimestamp(r.updated_at),
            lastLoginAt: normalizePgNullableIsoTimestamp(r.last_login_at),
          };
        },
        () => readLocalSnapshot().users.find((u) => u.id === id) ?? null
      );
  },

  async findUserByEmail(email: string): Promise<UserRecord | null> {
    const normalized = email.trim().toLowerCase();
    return runWithDbFallback(
      async (sql) => {
        await ensurePostgresBootstrapAdmin(sql);
        const rows = await sql<
          {
            id: string;
            email: string;
            name: string;
            role: UserRecord["role"];
            password_hash: string;
            is_active: boolean;
            must_change_password?: boolean;
            session_version?: number;
            password_changed_at?: unknown;
            recovery_token_hash?: string | null;
            recovery_expires_at?: unknown;
            created_at: unknown;
            updated_at: unknown;
            last_login_at: unknown;
          }[]
        >`SELECT * FROM users WHERE email = ${normalized} LIMIT 1`;
        if (!rows[0]) return null;
        const r = rows[0];
        return {
          id: r.id,
          email: r.email,
          name: r.name,
          role: r.role,
          passwordHash: r.password_hash,
          isActive: r.is_active,
          mustChangePassword: Boolean(r.must_change_password),
          sessionVersion: r.session_version ?? 1,
          passwordChangedAt: normalizePgNullableIsoTimestamp(
            r.password_changed_at
          ),
          recoveryTokenHash: r.recovery_token_hash ?? null,
          recoveryExpiresAt: normalizePgNullableIsoTimestamp(
            r.recovery_expires_at
          ),
          createdAt: normalizePgIsoTimestamp(r.created_at),
          updatedAt: normalizePgIsoTimestamp(r.updated_at),
          lastLoginAt: normalizePgNullableIsoTimestamp(r.last_login_at),
        };
      },
      () =>
        readLocalSnapshot().users.find(
          (u) => u.email.toLowerCase() === normalized
        ) ?? null
    );
  },

  async findUserByRecoveryTokenHash(tokenHash: string): Promise<UserRecord | null> {
    if (!tokenHash) return null;
    return runWithDbFallback(
      async (sql) => {
        const rows = await sql<
          {
            id: string;
            email: string;
            name: string;
            role: UserRecord["role"];
            password_hash: string;
            is_active: boolean;
            must_change_password?: boolean;
            session_version?: number;
            password_changed_at?: unknown;
            recovery_token_hash?: string | null;
            recovery_expires_at?: unknown;
            created_at: unknown;
            updated_at: unknown;
            last_login_at: unknown;
          }[]
        >`SELECT * FROM users WHERE recovery_token_hash = ${tokenHash} LIMIT 1`;
        if (!rows[0]) return null;
        const r = rows[0];
        return {
          id: r.id,
          email: r.email,
          name: r.name,
          role: r.role,
          passwordHash: r.password_hash,
          isActive: r.is_active,
          mustChangePassword: Boolean(r.must_change_password),
          sessionVersion: r.session_version ?? 1,
          passwordChangedAt: normalizePgNullableIsoTimestamp(
            r.password_changed_at
          ),
          recoveryTokenHash: r.recovery_token_hash ?? null,
          recoveryExpiresAt: normalizePgNullableIsoTimestamp(
            r.recovery_expires_at
          ),
          createdAt: normalizePgIsoTimestamp(r.created_at),
          updatedAt: normalizePgIsoTimestamp(r.updated_at),
          lastLoginAt: normalizePgNullableIsoTimestamp(r.last_login_at),
        };
      },
      () =>
        readLocalSnapshot().users.find(
          (u) => u.recoveryTokenHash === tokenHash
        ) ?? null
    );
  },

  async listUsers(): Promise<SafeUser[]> {
    return dedupeInFlight("list_users", () =>
      runWithDbFallback(
        async (sql) => {
          await ensurePostgresBootstrapAdmin(sql);
          const rows = await sql<
            {
              id: string;
              email: string;
              name: string;
              role: UserRecord["role"];
              is_active: boolean;
              must_change_password?: boolean;
              session_version?: number;
              password_changed_at?: unknown;
              created_at: unknown;
              last_login_at: unknown;
            }[]
          >`SELECT id, email, name, role, is_active, must_change_password, session_version, password_changed_at, created_at, last_login_at FROM users ORDER BY created_at ASC`;
          return rows.map((r) => ({
            id: r.id,
            email: r.email,
            name: r.name,
            role: r.role,
            isActive: r.is_active,
            mustChangePassword: Boolean(r.must_change_password),
            sessionVersion: r.session_version ?? 1,
            passwordChangedAt: normalizePgNullableIsoTimestamp(
              r.password_changed_at
            ),
            createdAt: normalizePgIsoTimestamp(r.created_at),
            lastLoginAt: normalizePgNullableIsoTimestamp(r.last_login_at),
          }));
        },
        () => readLocalSnapshot().users.map(toSafeUser)
      )
    );
  },

  async recordUserLogin(userId: string): Promise<void> {
    const now = new Date().toISOString();
    await runWithDbFallback(
      async (sql) => {
        await sql`
          UPDATE users SET last_login_at = ${now}, updated_at = ${now} WHERE id = ${userId}
        `;
        return true;
      },
      () => {
        const snap = readLocalSnapshot();
        const target = snap.users.find((u) => u.id === userId);
        if (target) {
          target.lastLoginAt = now;
          target.updatedAt = now;
          writeLocalSnapshot(snap);
        }
        return true;
      }
    );
  },

  async createUser(input: {
    email: string;
    name: string;
    role: UserRecord["role"];
    passwordHash: string;
    mustChangePassword?: boolean;
  }): Promise<SafeUser> {
    const normalizedEmail = input.email.trim().toLowerCase();
    const existing = await this.findUserByEmail(normalizedEmail);
    if (existing) {
      throw new Error("A user account with this email address already exists.");
    }
    const now = new Date().toISOString();
    const created: UserRecord = {
      id: `usr_${randomBytes(8).toString("hex")}`,
      email: normalizedEmail,
      name: input.name.trim(),
      role: input.role,
      passwordHash: input.passwordHash,
      isActive: true,
      mustChangePassword: Boolean(input.mustChangePassword),
      sessionVersion: 1,
      passwordChangedAt: input.mustChangePassword ? null : now,
      recoveryTokenHash: null,
      recoveryExpiresAt: null,
      createdAt: now,
      updatedAt: now,
      lastLoginAt: null,
    };

    return runWithDbFallback(
      async (sql) => {
        await sql`
          INSERT INTO users (
            id, email, name, role, password_hash, is_active,
            must_change_password, session_version, password_changed_at,
            recovery_token_hash, recovery_expires_at,
            created_at, updated_at, last_login_at
          )
          VALUES (
            ${created.id},
            ${created.email},
            ${created.name},
            ${created.role},
            ${created.passwordHash},
            ${created.isActive},
            ${Boolean(created.mustChangePassword)},
            ${created.sessionVersion ?? 1},
            ${created.passwordChangedAt ?? null},
            ${null},
            ${null},
            ${created.createdAt},
            ${created.updatedAt},
            ${created.lastLoginAt ?? null}
          )
        `;
        return toSafeUser(created);
      },
      () => {
        const snap = readLocalSnapshot();
        snap.users.push(created);
        writeLocalSnapshot(snap);
        return toSafeUser(created);
      }
    );
  },

  /**
   * Atomically creates the very first SUPER_ADMIN account when and only when zero
   * staff users exist. Eliminates TOCTOU race conditions under concurrent requests
   * via PostgreSQL transactional advisory locks + in-process mutex serialization.
   */
  async createInitialSuperAdminAtomically(input: {
    email: string;
    name: string;
    passwordHash: string;
  }): Promise<
    { status: "created"; user: SafeUser } | { status: "already_initialized" }
  > {
    const normalizedEmail = input.email.trim().toLowerCase();
    const now = new Date().toISOString();
    const candidate: UserRecord = {
      id: `usr_${randomBytes(8).toString("hex")}`,
      email: normalizedEmail,
      name: input.name.trim(),
      role: "SUPER_ADMIN",
      passwordHash: input.passwordHash,
      isActive: true,
      mustChangePassword: false,
      sessionVersion: 1,
      passwordChangedAt: now,
      recoveryTokenHash: null,
      recoveryExpiresAt: null,
      createdAt: now,
      updatedAt: now,
      lastLoginAt: now,
    };

    return withAtomicKeyLock("initial_setup_super_admin", () =>
      runWithDbFallback(
        async (sql) => {
          return sql.begin(async (txRaw) => {
            const tx = txRaw as unknown as ReturnType<typeof postgres>;
            await tx`SELECT pg_advisory_xact_lock(7946001)`;
            await ensurePostgresBootstrapAdmin(tx);

            const countRows = await tx<{ cnt: number }[]>`
              SELECT count(*)::int AS cnt FROM users
            `;
            if ((countRows[0]?.cnt ?? 0) > 0) {
              return { status: "already_initialized" as const };
            }

            await tx`
              INSERT INTO users (
                id, email, name, role, password_hash, is_active,
                must_change_password, session_version, password_changed_at,
                recovery_token_hash, recovery_expires_at,
                created_at, updated_at, last_login_at
              )
              VALUES (
                ${candidate.id},
                ${candidate.email},
                ${candidate.name},
                ${candidate.role},
                ${candidate.passwordHash},
                ${candidate.isActive},
                ${false},
                ${1},
                ${candidate.passwordChangedAt ?? null},
                ${null},
                ${null},
                ${candidate.createdAt},
                ${candidate.updatedAt},
                ${candidate.lastLoginAt ?? null}
              )
            `;
            return { status: "created" as const, user: toSafeUser(candidate) };
          });
        },
        () => {
          const snap = readLocalSnapshot();
          if (snap.users.length > 0) {
            return { status: "already_initialized" as const };
          }
          snap.users.push(candidate);
          writeLocalSnapshot(snap);
          return { status: "created" as const, user: toSafeUser(candidate) };
        }
      )
    );
  },

  /**
   * Atomically verifies and consumes a single-use password recovery token hash,
   * rotating the password, clearing recovery columns, and bumping sessionVersion
   * in a single conditional UPDATE ... RETURNING so concurrent replay attempts fail.
   */
  async consumeRecoveryTokenAtomically(input: {
    tokenHash: string;
    newPasswordHash: string;
    nowIso?: string;
  }): Promise<SafeUser | null> {
    const nowIso = input.nowIso ?? new Date().toISOString();
    const nowMs = Date.parse(nowIso);

    return withAtomicKeyLock(`recovery_token:${input.tokenHash}`, () =>
      runWithDbFallback(
        async (sql) => {
          await ensurePostgresBootstrapAdmin(sql);
          const rows = await sql<
            {
              id: string;
              email: string;
              name: string;
              role: UserRecord["role"];
              is_active: boolean;
              must_change_password?: boolean;
              session_version?: number;
              password_changed_at?: string | null;
              created_at: string;
              last_login_at: string | null;
            }[]
          >`
            UPDATE users
            SET
              password_hash = ${input.newPasswordHash},
              must_change_password = FALSE,
              session_version = COALESCE(session_version, 1) + 1,
              password_changed_at = ${nowIso},
              recovery_token_hash = NULL,
              recovery_expires_at = NULL,
              updated_at = ${nowIso}
            WHERE recovery_token_hash = ${input.tokenHash}
              AND is_active = TRUE
              AND recovery_expires_at IS NOT NULL
              AND recovery_expires_at > ${nowIso}
            RETURNING
              id, email, name, role, is_active,
              must_change_password, session_version, password_changed_at,
              created_at, last_login_at
          `;

          const r = rows[0];
          if (!r) return null;
          return {
            id: r.id,
            email: r.email,
            name: r.name,
            role: r.role,
            isActive: r.is_active,
            mustChangePassword: Boolean(r.must_change_password),
            sessionVersion: r.session_version ?? 1,
            passwordChangedAt: normalizePgNullableIsoTimestamp(
              r.password_changed_at
            ),
            createdAt: normalizePgIsoTimestamp(r.created_at),
            lastLoginAt: normalizePgNullableIsoTimestamp(r.last_login_at),
          };
        },
        () => {
          const snap = readLocalSnapshot();
          const idx = snap.users.findIndex(
            (u) =>
              u.recoveryTokenHash === input.tokenHash &&
              u.isActive &&
              Boolean(u.recoveryExpiresAt) &&
              Date.parse(u.recoveryExpiresAt as string) > nowMs
          );
          if (idx === -1) return null;

          const current = snap.users[idx];
          const updated: UserRecord = {
            ...current,
            passwordHash: input.newPasswordHash,
            mustChangePassword: false,
            sessionVersion: (current.sessionVersion ?? 1) + 1,
            passwordChangedAt: nowIso,
            recoveryTokenHash: null,
            recoveryExpiresAt: null,
            updatedAt: nowIso,
          };
          snap.users[idx] = updated;
          writeLocalSnapshot(snap);
          return toSafeUser(updated);
        }
      )
    );
  },

  async updateUser(
    id: string,
    patch: {
      name?: string;
      role?: UserRecord["role"];
      isActive?: boolean;
      passwordHash?: string;
      mustChangePassword?: boolean;
      bumpSessionVersion?: boolean;
      recoveryTokenHash?: string | null;
      recoveryExpiresAt?: string | null;
    }
  ): Promise<SafeUser | null> {
    const current = await this.findUserById(id);
    if (!current) return null;

    const now = new Date().toISOString();
    const shouldBumpSession =
      Boolean(patch.bumpSessionVersion) ||
      Boolean(patch.passwordHash) ||
      patch.isActive === false ||
      (patch.role !== undefined && patch.role !== current.role);

    const updated: UserRecord = {
      ...current,
      name: patch.name !== undefined ? patch.name.trim() : current.name,
      role: patch.role !== undefined ? patch.role : current.role,
      isActive:
        patch.isActive !== undefined ? patch.isActive : current.isActive,
      passwordHash:
        patch.passwordHash !== undefined
          ? patch.passwordHash
          : current.passwordHash,
      mustChangePassword:
        patch.mustChangePassword !== undefined
          ? patch.mustChangePassword
          : patch.passwordHash !== undefined
            ? false
            : Boolean(current.mustChangePassword),
      sessionVersion:
        (current.sessionVersion ?? 1) + (shouldBumpSession ? 1 : 0),
      passwordChangedAt:
        patch.passwordHash !== undefined
          ? now
          : (current.passwordChangedAt ?? null),
      recoveryTokenHash:
        patch.recoveryTokenHash !== undefined
          ? patch.recoveryTokenHash
          : (current.recoveryTokenHash ?? null),
      recoveryExpiresAt:
        patch.recoveryExpiresAt !== undefined
          ? patch.recoveryExpiresAt
          : (current.recoveryExpiresAt ?? null),
      updatedAt: now,
    };

    return runWithDbFallback(
      async (sql) => {
        const rows = await sql<{ session_version: number }[]>`
          UPDATE users
          SET
            name = ${updated.name},
            role = ${updated.role},
            is_active = ${updated.isActive},
            password_hash = ${updated.passwordHash},
            must_change_password = ${Boolean(updated.mustChangePassword)},
            session_version = COALESCE(session_version, 1) + ${shouldBumpSession ? 1 : 0},
            password_changed_at = ${updated.passwordChangedAt ?? null},
            recovery_token_hash = ${updated.recoveryTokenHash ?? null},
            recovery_expires_at = ${updated.recoveryExpiresAt ?? null},
            updated_at = ${updated.updatedAt}
          WHERE id = ${id}
          RETURNING session_version
        `;
        if (!rows[0]) return null;
        return toSafeUser({ ...updated, sessionVersion: rows[0].session_version });
      },
      () => {
        const snap = readLocalSnapshot();
        const index = snap.users.findIndex((u) => u.id === id);
        if (index === -1) return null;
        const latestVersion = snap.users[index]?.sessionVersion ?? 1;
        const next = { ...updated, sessionVersion: latestVersion + (shouldBumpSession ? 1 : 0) };
        snap.users[index] = next;
        writeLocalSnapshot(snap);
        return toSafeUser(next);
      }
    );
  },

  /** Compare-and-swap revocation: replayed stale tokens cannot revoke newer sessions. */
  async revokeSessionsForVersion(userId: string, expectedVersion: number): Promise<{
    id: string; email: string; name: string; role: UserRecord["role"];
  } | null> {
    if (!Number.isSafeInteger(expectedVersion) || expectedVersion < 1) return null;
    return runWithDbFallback(
      async (sql) => {
        const rows = await sql<{ id: string; email: string; name: string; role: UserRecord["role"] }[]>`
          UPDATE users
          SET session_version = COALESCE(session_version, 1) + 1, updated_at = NOW()
          WHERE id = ${userId} AND is_active = TRUE AND COALESCE(session_version, 1) = ${expectedVersion}
          RETURNING id, email, name, role
        `;
        return rows[0] ?? null;
      },
      () => {
        // The fallback writer suppresses errors and is not cross-process atomic.
        throw new Error("Secure logout requires a writable PostgreSQL database.");
      }
    );
  },

  async revokeUserSessions(userId: string): Promise<number | null> {
    const updated = await this.updateUser(userId, { bumpSessionVersion: true });
    return updated ? updated.sessionVersion : null;
  },

};
