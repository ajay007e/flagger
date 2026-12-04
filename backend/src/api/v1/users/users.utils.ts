import { randomBytes } from "node:crypto";

import bcrypt from "bcrypt";

import { BCRYPT_COST } from "../auth/auth.constants";
import { TEMP_PASSWORD_BYTES } from "./users.constants";
import type { AuditClient } from "@/lib/audit";
import { AppError, ERROR_CODES } from "@/lib/errors";
import { userRepository } from "@/repositories/user";

export async function assertNotLastAdmin(
  tx: AuditClient,
  userId: number,
): Promise<void> {
  const adminIds = await userRepository.lockActiveAdminIds(tx);

  if (adminIds.length === 1 && adminIds[0] === userId) {
    throw new AppError(ERROR_CODES.LAST_ADMIN);
  }
}

export async function generateTemporaryPassword(): Promise<{
  temporaryPassword: string;
  hash: string;
}> {
  const temporaryPassword =
    randomBytes(TEMP_PASSWORD_BYTES).toString("base64url");
  const hash = await bcrypt.hash(temporaryPassword, BCRYPT_COST);

  return { temporaryPassword, hash };
}
