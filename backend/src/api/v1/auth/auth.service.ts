import bcrypt from "bcrypt";

import { prisma } from "@/config/db";
import {
  ACTOR_TYPES,
  OUTCOMES,
  writeAuditLog,
  type RequestMeta,
} from "@/lib/audit";
import { AppError, ERROR_CODES } from "@/lib/errors";
import { getLogger, setLogMeta } from "@/lib/logger";
import { userRepository, type User } from "@/repositories/user";

import {
  AUTH_ACTIONS,
  BCRYPT_COST,
  INVALID_CREDENTIALS_MESSAGE,
} from "./auth.constants";
import type {
  ChangePasswordInput,
  ChangePasswordResult,
  LoginInput,
  LoginResult,
  SetupAdminInput,
  SetupAdminResult,
} from "./auth.types";

const log = getLogger("auth");

const DUMMY_PASSWORD_HASH = bcrypt.hashSync(
  "dummy-password-for-timing-parity",
  BCRYPT_COST,
);

function toSetupAdminResult(user: User): SetupAdminResult {
  return { id: user.id, email: user.email, name: user.name, type: user.type };
}

function toLoginResult(user: User): LoginResult {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    type: user.type,
    mustChangePassword: user.mustChangePassword,
    sessionVersion: user.sessionVersion,
  };
}

export async function setupAdmin(
  input: SetupAdminInput,
  request: RequestMeta,
): Promise<SetupAdminResult> {
  return prisma.$transaction(async (tx) => {
    if (await userRepository.hasActiveAdmin(tx)) {
      log.warn(
        "auth.setup.rejected",
        "Admin setup refused because an active admin already exists",
        { data: { reason: "admin_exists" } },
      );
      throw new AppError(ERROR_CODES.NOT_FOUND);
    }

    const existing = await userRepository.findByEmail(tx, input.email);

    if (existing) {
      log.warn(
        "auth.setup.rejected",
        "Admin setup refused because the email is already in use",
        { data: { reason: "email_taken" } },
      );
      throw new AppError(ERROR_CODES.CONFLICT, "Email already in use");
    }

    const password = await bcrypt.hash(input.password, BCRYPT_COST);

    const user = await userRepository.create(tx, {
      email: input.email,
      name: input.name,
      password,
      type: "admin",
      isActive: true,
      mustChangePassword: false,
      updatedBy: null,
    });

    const result = toSetupAdminResult(user);

    await writeAuditLog(tx, {
      actorType: ACTOR_TYPES.SYSTEM,
      action: AUTH_ACTIONS.SETUP_ADMIN,
      resourceType: "user",
      resourceId: String(user.id),
      outcome: OUTCOMES.SUCCESS,
      after: result,
      request,
    });

    return result;
  });
}

export async function login(
  input: LoginInput,
  request: RequestMeta,
): Promise<LoginResult> {
  const user = await userRepository.findByEmail(prisma, input.email);

  if (user) {
    setLogMeta({ userId: user.id });
  }

  const passwordMatches = await bcrypt.compare(
    input.password,
    user?.password ?? DUMMY_PASSWORD_HASH,
  );

  if (!user || !user.isActive || !passwordMatches) {
    log.warn("auth.login.rejected", "Login rejected", {
      data: {
        userFound: Boolean(user),
        userActive: user?.isActive ?? false,
        passwordMatches,
      },
    });

    await writeAuditLog(prisma, {
      actorType: ACTOR_TYPES.SYSTEM,
      action: AUTH_ACTIONS.LOGIN_FAILED,
      resourceType: "user",
      resourceId: user ? String(user.id) : null,
      outcome: OUTCOMES.FAILURE,
      metadata: user ? undefined : { attemptedEmail: input.email },
      request,
    });

    throw new AppError(
      ERROR_CODES.UNAUTHENTICATED,
      INVALID_CREDENTIALS_MESSAGE,
    );
  }

  const result = toLoginResult(user);

  await writeAuditLog(prisma, {
    actorType: ACTOR_TYPES.USER,
    actorId: user.id,
    action: AUTH_ACTIONS.LOGIN,
    resourceType: "user",
    resourceId: String(user.id),
    outcome: OUTCOMES.SUCCESS,
    request,
  });

  return result;
}

export async function changePassword(
  userId: number,
  input: ChangePasswordInput,
  request: RequestMeta,
): Promise<ChangePasswordResult> {
  const user = await userRepository.findById(prisma, userId);

  if (!user) {
    log.warn(
      "auth.password.rejected",
      "Password change rejected because the user no longer exists",
      { data: { reason: "user_missing" } },
    );
    throw new AppError(ERROR_CODES.SESSION_EXPIRED);
  }

  const currentPasswordMatches = await bcrypt.compare(
    input.currentPassword,
    user.password,
  );

  if (!currentPasswordMatches) {
    log.warn(
      "auth.password.rejected",
      "Password change rejected because the current password is incorrect",
      { data: { reason: "current_incorrect" } },
    );
    throw new AppError(
      ERROR_CODES.VALIDATION_ERROR,
      "Current password is incorrect",
    );
  }

  const newPasswordMatchesCurrent = await bcrypt.compare(
    input.newPassword,
    user.password,
  );

  if (newPasswordMatchesCurrent) {
    log.warn(
      "auth.password.rejected",
      "Password change rejected because the new password matches the current one",
      { data: { reason: "unchanged" } },
    );
    throw new AppError(
      ERROR_CODES.VALIDATION_ERROR,
      "New password must be different from your current password",
    );
  }

  const password = await bcrypt.hash(input.newPassword, BCRYPT_COST);
  const sessionVersion = user.sessionVersion + 1;

  await userRepository.update(prisma, user.id, {
    password,
    mustChangePassword: false,
    sessionVersion,
    updatedBy: user.id,
  });

  await writeAuditLog(prisma, {
    actorType: ACTOR_TYPES.USER,
    actorId: user.id,
    action: AUTH_ACTIONS.PASSWORD_CHANGED,
    resourceType: "user",
    resourceId: String(user.id),
    outcome: OUTCOMES.SUCCESS,
    request,
  });

  return { sessionVersion };
}
