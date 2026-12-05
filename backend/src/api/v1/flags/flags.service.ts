import { prisma } from "@/config/db";
import {
  ACTOR_TYPES,
  OUTCOMES,
  writeAuditLog,
  type RequestMeta,
} from "@/lib/audit";
import {
  ANY,
  canSee,
  hasPermission,
  resolveFlagScope,
  withFlagCapabilities,
  type AccessUser,
  assertAllEnvironments,
} from "@/lib/authorization";
import { AppError, ERROR_CODES } from "@/lib/errors";
import {
  getSkipTake,
  toPaginatedData,
  type PaginatedData,
} from "@/lib/pagination";
import { entityRepository } from "@/repositories/entity";
import { flagRepository, type Flag } from "@/repositories/flag";
import { flagEnvironmentRepository } from "@/repositories/flag-environment";
import { flagVariantRepository } from "@/repositories/flag-variant";
import { projectRepository } from "@/repositories/project";
import type { DbClient } from "@/repositories/types";

import { FLAG_ACTIONS, FLAG_RESOURCE_TYPE } from "./flags.constants";
import type {
  CreateFlagBody,
  FlagDetail,
  FlagListItem,
  FlagWithVariants,
  ListFlagsQuery,
  UpdateFlagBody,
} from "./flags.types";
import {
  buildVariants,
  flagAuditShape,
  toEnvironmentSummary,
} from "./flags.utils";

export function createFlag(
  projectId: number,
  entityId: number,
  body: CreateFlagBody,
  actorId: number,
  request: RequestMeta,
): Promise<FlagWithVariants> {
  return prisma.$transaction(async (tx) => {
    if (!(await projectRepository.findActiveById(tx, projectId))) {
      throw new AppError(ERROR_CODES.NOT_FOUND, "Project not found");
    }

    // Filters by projectId, so another project's entity is not found.
    if (!(await entityRepository.findActiveById(tx, projectId, entityId))) {
      throw new AppError(ERROR_CODES.NOT_FOUND, "Entity not found");
    }

    const reserved = await flagRepository.findByEntityAndKeyIncludingDeleted(
      tx,
      entityId,
      body.key,
    );

    if (reserved) {
      throw new AppError(
        ERROR_CODES.CONFLICT,
        "Flag key already in use in this entity",
      );
    }

    const flag = await flagRepository.create(tx, {
      entityId,
      key: body.key,
      name: body.name,
      description: body.description,
      type: body.type,
      updatedBy: actorId,
    });

    const variants: FlagWithVariants["variants"] = [];

    for (const draft of buildVariants(body)) {
      variants.push(
        await flagVariantRepository.create(tx, { flagId: flag.id, ...draft }),
      );
    }

    const result = { ...flag, variants };

    await writeAuditLog(tx, {
      actorType: ACTOR_TYPES.USER,
      actorId,
      action: FLAG_ACTIONS.CREATED,
      resourceType: FLAG_RESOURCE_TYPE,
      resourceId: String(flag.id),
      projectId,
      entityId,
      outcome: OUTCOMES.SUCCESS,
      after: flagAuditShape(result),
      request,
    });

    return result;
  });
}

// Hidden, missing, deleted and mismatched all give the same default 404.
async function assertEntityVisible(
  user: AccessUser,
  projectId: number,
  entityId: number,
): Promise<void> {
  const found =
    (await canSee(user, { projectId, entityId })) &&
    (await projectRepository.findActiveById(prisma, projectId)) &&
    (await entityRepository.findActiveById(prisma, projectId, entityId));

  if (!found) throw new AppError(ERROR_CODES.NOT_FOUND);
}

export async function listFlags(
  projectId: number,
  entityId: number,
  query: ListFlagsQuery,
  user: AccessUser,
): Promise<PaginatedData<FlagListItem>> {
  await assertEntityVisible(user, projectId, entityId);

  const includeDeleted =
    query.includeDeleted &&
    (await hasPermission(user, "flag:delete", {
      projectId,
      entityId,
      environmentId: ANY,
    }));

  const { items, total } = await flagRepository.findPage(prisma, entityId, {
    scope: await resolveFlagScope(user),
    includeDeleted,
    search: query.search,
    type: query.type,
    ...getSkipTake(query),
  });

  return toPaginatedData(
    await withFlagCapabilities(user, projectId, items),
    total,
    query,
  );
}

export async function getFlag(
  projectId: number,
  entityId: number,
  flagId: number,
  user: AccessUser,
): Promise<FlagDetail> {
  await assertEntityVisible(user, projectId, entityId);

  const flag = await flagRepository.findById(prisma, entityId, flagId);

  if (!flag || flag.deletedAt) throw new AppError(ERROR_CODES.NOT_FOUND);

  const [[item], variants, rows] = await Promise.all([
    withFlagCapabilities(user, projectId, [flag]),
    flagVariantRepository.findByFlag(prisma, flag.id),
    flagEnvironmentRepository.findByFlagWithEnvironment(prisma, flag.id),
  ]);

  return { ...item, variants, environments: rows.map(toEnvironmentSummary) };
}

export function updateFlag(
  projectId: number,
  entityId: number,
  flagId: number,
  body: UpdateFlagBody,
  actorId: number,
  request: RequestMeta,
): Promise<FlagWithVariants> {
  return prisma.$transaction(async (tx) => {
    const found =
      (await projectRepository.findActiveById(tx, projectId)) &&
      (await entityRepository.findActiveById(tx, projectId, entityId));
    const flag = found
      ? await flagRepository.findById(tx, entityId, flagId)
      : null;

    if (!flag || flag.deletedAt) throw new AppError(ERROR_CODES.NOT_FOUND);

    const variants = await flagVariantRepository.findByFlag(tx, flag.id);
    const before = { ...flag, variants };

    const unchanged =
      (body.name === undefined || body.name === flag.name) &&
      (body.description === undefined || body.description === flag.description);

    if (unchanged) return before;

    const updated = await flagRepository.update(tx, flag.id, {
      ...body,
      updatedBy: actorId,
    });
    const after = { ...updated, variants };

    await writeAuditLog(tx, {
      actorType: ACTOR_TYPES.USER,
      actorId,
      action: FLAG_ACTIONS.UPDATED,
      resourceType: FLAG_RESOURCE_TYPE,
      resourceId: String(flag.id),
      projectId,
      entityId,
      outcome: OUTCOMES.SUCCESS,
      before: flagAuditShape(before),
      after: flagAuditShape(after),
      request,
    });

    return after;
  });
}

async function findFlagInState(
  client: DbClient,
  projectId: number,
  entityId: number,
  flagId: number,
  deleted: boolean,
): Promise<Flag> {
  const found =
    (await projectRepository.findActiveById(client, projectId)) &&
    (await entityRepository.findActiveById(client, projectId, entityId));
  const flag = found
    ? await flagRepository.findById(client, entityId, flagId)
    : null;

  if (!flag || (flag.deletedAt !== null) !== deleted) {
    throw new AppError(ERROR_CODES.NOT_FOUND);
  }

  return flag;
}

// Soft delete and restore leave environment rows and rules untouched.
async function setFlagDeleted(
  projectId: number,
  entityId: number,
  flagId: number,
  deleted: boolean,
  user: AccessUser,
  request: RequestMeta,
): Promise<FlagWithVariants> {
  // 404 comes before the environment check, which only ever answers 403.
  const flag = await findFlagInState(
    prisma,
    projectId,
    entityId,
    flagId,
    !deleted,
  );

  await assertAllEnvironments(user, "flag:delete", {
    id: flag.id,
    entityId,
    projectId,
  });

  return prisma.$transaction(async (tx) => {
    const current = await findFlagInState(
      tx,
      projectId,
      entityId,
      flagId,
      !deleted,
    );
    const variants = await flagVariantRepository.findByFlag(tx, current.id);
    const changed = deleted
      ? await flagRepository.softDelete(tx, current.id, user.id)
      : await flagRepository.restore(tx, current.id, user.id);
    const after = { ...changed, variants };

    await writeAuditLog(tx, {
      actorType: ACTOR_TYPES.USER,
      actorId: user.id,
      action: deleted ? FLAG_ACTIONS.DELETED : FLAG_ACTIONS.RESTORED,
      resourceType: FLAG_RESOURCE_TYPE,
      resourceId: String(current.id),
      projectId,
      entityId,
      outcome: OUTCOMES.SUCCESS,
      before: flagAuditShape({ ...current, variants }),
      after: flagAuditShape(after),
      request,
    });

    return after;
  });
}

export async function deleteFlag(
  projectId: number,
  entityId: number,
  flagId: number,
  user: AccessUser,
  request: RequestMeta,
): Promise<void> {
  await setFlagDeleted(projectId, entityId, flagId, true, user, request);
}

export function restoreFlag(
  projectId: number,
  entityId: number,
  flagId: number,
  user: AccessUser,
  request: RequestMeta,
): Promise<FlagWithVariants> {
  return setFlagDeleted(projectId, entityId, flagId, false, user, request);
}
