import { prisma } from "@/config/db";
import { AppError, ERROR_CODES } from "@/lib/errors";
import { getLogger } from "@/lib/logger";
import type { Permission } from "@/lib/permissions";
import { flagEnvironmentRepository } from "@/repositories/flag-environment";

import {
  createAccessChecker,
  type AccessChecker,
  type AccessUser,
} from "./access";
import { requires } from "./rules";
import { ANY, type AccessTarget, type FlagCapabilities } from "./types";

const log = getLogger("authorization");

export interface FlagRef {
  id: number;
  entityId: number;
  projectId: number;
}

async function allowsAllEnvironments(
  checker: AccessChecker,
  permission: Permission,
  flag: FlagRef,
  environmentIds: readonly number[],
): Promise<boolean> {
  // With no rows, still require the permission on the entity.
  const targets: AccessTarget["environmentId"][] =
    environmentIds.length > 0 ? [...environmentIds] : [ANY];

  const results = await Promise.all(
    targets.map((environmentId) =>
      checker.can(requires(permission), {
        projectId: flag.projectId,
        entityId: flag.entityId,
        environmentId,
      }),
    ),
  );

  return results.every(Boolean);
}

export async function assertAllEnvironments(
  user: AccessUser,
  permission: Permission,
  flag: FlagRef,
): Promise<void> {
  const rows = await flagEnvironmentRepository.findByFlag(prisma, flag.id);
  const allowed = await allowsAllEnvironments(
    createAccessChecker(user),
    permission,
    flag,
    rows.map((row) => row.environmentId),
  );

  if (!allowed) {
    log.info(
      "authorization.denied",
      "Request denied because the permission is missing in some flag environment",
      { data: { permission } },
    );
    throw new AppError(ERROR_CODES.FORBIDDEN);
  }
}

export async function withFlagCapabilities<
  T extends { id: number; entityId: number; deletedAt: Date | null },
>(
  user: AccessUser,
  projectId: number,
  flags: readonly T[],
): Promise<(T & { capabilities: FlagCapabilities })[]> {
  const checker = createAccessChecker(user);
  const rows = await flagEnvironmentRepository.findByFlags(
    prisma,
    flags.map((flag) => flag.id),
  );

  return Promise.all(
    flags.map(async (item) => {
      const flag = { id: item.id, entityId: item.entityId, projectId };
      const environmentIds = rows
        .filter((row) => row.flagId === item.id)
        .map((row) => row.environmentId);

      const [updateAny, updateAll, deleteAll] = await Promise.all([
        checker.can(requires("flag:update"), {
          projectId,
          entityId: item.entityId,
          environmentId: ANY,
        }),
        allowsAllEnvironments(checker, "flag:update", flag, environmentIds),
        allowsAllEnvironments(checker, "flag:delete", flag, environmentIds),
      ]);
      const deleted = item.deletedAt !== null;

      return {
        ...item,
        capabilities: {
          canUpdate: !deleted && updateAny,
          canDelete: !deleted && deleteAll,
          canRestore: deleted && deleteAll,
          canPurge: deleted && deleteAll && environmentIds.length === 0,
          canCreateVariant: !deleted && updateAny,
          canEditVariants: !deleted && updateAll,
        },
      };
    }),
  );
}
