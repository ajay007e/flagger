import { prisma } from "@/config/db";
import {
  ACTOR_TYPES,
  OUTCOMES,
  writeAuditLog,
  type AuditClient,
  type RequestMeta,
} from "@/lib/audit";
import {
  resolveEntityScope,
  toIdFilter,
  WithCapabilities,
  withCatalogCapabilities,
  type AccessUser,
} from "@/lib/authorization";
import { AppError, ERROR_CODES } from "@/lib/errors";
import { getLogger } from "@/lib/logger";
import { entityRepository, type Entity } from "@/repositories/entity";
import { projectRepository } from "@/repositories/project";

import { ENTITY_ACTIONS, ENTITY_RESOURCE_TYPE } from "./entities.constants";
import type {
  CreateEntityInput,
  ListEntitiesQuery,
  UpdateEntityInput,
} from "./entities.types";
import { getSkipTake, PaginatedData, toPaginatedData } from "@/lib/pagination";

const log = getLogger("entities");

function auditShape(entity: Entity) {
  return {
    projectId: entity.projectId,
    key: entity.key,
    name: entity.name,
    description: entity.description,
    deletedAt: entity.deletedAt,
  };
}

function audit(
  tx: AuditClient,
  actorId: number,
  action: string,
  entity: Entity,
  request: RequestMeta,
  diff: { before?: unknown; after?: unknown },
) {
  return writeAuditLog(tx, {
    actorType: ACTOR_TYPES.USER,
    actorId,
    action,
    resourceType: ENTITY_RESOURCE_TYPE,
    resourceId: String(entity.id),
    projectId: entity.projectId,
    entityId: entity.id,
    outcome: OUTCOMES.SUCCESS,
    ...diff,
    request,
  });
}

async function assertProjectActive(
  tx: AuditClient,
  projectId: number,
): Promise<void> {
  if (!(await projectRepository.findActiveById(tx, projectId))) {
    throw new AppError(ERROR_CODES.NOT_FOUND, "Project not found");
  }
}

export async function listEntities(
  projectId: number,
  query: ListEntitiesQuery,
  user: AccessUser,
): Promise<PaginatedData<WithCapabilities<Entity>>> {
  const scope = await resolveEntityScope(user, "flag:read", projectId);

  if (scope !== "all" && scope.length === 0) {
    throw new AppError(ERROR_CODES.NOT_FOUND, "Project not found");
  }

  await assertProjectActive(prisma, projectId);

  const { items, total } = await entityRepository.findPageByProject(
    prisma,
    projectId,
    {
      includeDeleted: query.includeDeleted && user.type === "admin",
      ids: toIdFilter(scope),
      ...getSkipTake(query),
    },
  );
  return toPaginatedData(
    await withCatalogCapabilities(user, items, (entity) => ({
      projectId: entity.projectId,
      entityId: entity.id,
    })),
    total,
    query,
  );
}

export function createEntity(
  projectId: number,
  input: CreateEntityInput,
  actorId: number,
  request: RequestMeta,
): Promise<Entity> {
  return prisma.$transaction(async (tx) => {
    await assertProjectActive(tx, projectId);

    const reserved = await entityRepository.findByKey(tx, projectId, input.key);

    if (reserved) {
      throw new AppError(
        ERROR_CODES.CONFLICT,
        "Entity key already in use in this project",
      );
    }

    const entity = await entityRepository.create(tx, {
      ...input,
      projectId,
      updatedBy: actorId,
    });

    await audit(tx, actorId, ENTITY_ACTIONS.CREATED, entity, request, {
      after: auditShape(entity),
    });

    return entity;
  });
}

export function updateEntity(
  projectId: number,
  id: number,
  input: UpdateEntityInput,
  actorId: number,
  request: RequestMeta,
): Promise<Entity> {
  return prisma.$transaction(async (tx) => {
    await assertProjectActive(tx, projectId);

    const before = await entityRepository.findActiveById(tx, projectId, id);

    if (!before) {
      throw new AppError(ERROR_CODES.NOT_FOUND, "Entity not found");
    }

    const entity = await entityRepository.update(tx, id, {
      ...input,
      updatedBy: actorId,
    });

    await audit(tx, actorId, ENTITY_ACTIONS.UPDATED, entity, request, {
      before: auditShape(before),
      after: auditShape(entity),
    });

    return entity;
  });
}

export function deleteEntity(
  projectId: number,
  id: number,
  actorId: number,
  request: RequestMeta,
): Promise<void> {
  return prisma.$transaction(async (tx) => {
    await assertProjectActive(tx, projectId);

    const before = await entityRepository.findActiveById(tx, projectId, id);

    if (!before) {
      throw new AppError(ERROR_CODES.NOT_FOUND, "Entity not found");
    }

    const entity = await entityRepository.softDelete(tx, id, actorId);

    await audit(tx, actorId, ENTITY_ACTIONS.DELETED, entity, request, {
      before: auditShape(before),
      after: auditShape(entity),
    });
  });
}

export function restoreEntity(
  projectId: number,
  id: number,
  actorId: number,
  request: RequestMeta,
): Promise<Entity> {
  return prisma.$transaction(async (tx) => {
    await assertProjectActive(tx, projectId);

    const before = await entityRepository.findAnyById(tx, projectId, id);

    if (!before || !before.deletedAt) {
      throw new AppError(ERROR_CODES.NOT_FOUND, "Deleted entity not found");
    }

    const entity = await entityRepository.restore(tx, id, actorId);

    if (entity.deletedAt !== null) {
      log.error(
        "entity.restore.invariant",
        "Entity is still marked deleted after restore",
        { data: { projectId, entityId: id } },
      );
    }

    await audit(tx, actorId, ENTITY_ACTIONS.RESTORED, entity, request, {
      before: auditShape(before),
      after: auditShape(entity),
    });

    return entity;
  });
}
