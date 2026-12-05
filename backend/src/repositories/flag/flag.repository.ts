import type { Prisma } from "@/generated/prisma/client";

import type { DbClient } from "../types";
import type {
  CreateFlagInput,
  Flag,
  FlagScope,
  FlagPageOptions,
  UpdateFlagInput,
} from "./flag.types";

function scopeFilter(scope: FlagScope): Prisma.FlagWhereInput {
  if (scope === "all") return {};

  // An empty OR matches no rows.
  return {
    OR: scope.map(({ projectId, entityId }) => ({
      entityId,
      ...(projectId !== undefined && { entity: { projectId } }),
    })),
  };
}

export async function findPage(
  client: DbClient,
  entityId: number,
  options: FlagPageOptions,
): Promise<{ items: Flag[]; total: number }> {
  const where: Prisma.FlagWhereInput = {
    entityId,
    AND: [scopeFilter(options.scope)],
    ...(options.includeDeleted ? {} : { deletedAt: null }),
    ...(options.type ? { type: options.type } : {}),
    ...(options.search
      ? {
          OR: [
            { key: { contains: options.search } },
            { name: { contains: options.search } },
          ],
        }
      : {}),
  };

  const [items, total] = await Promise.all([
    client.flag.findMany({
      where,
      orderBy: [{ name: "asc" }, { id: "asc" }],
      skip: options.skip,
      take: options.take,
    }),
    client.flag.count({ where }),
  ]);

  return { items, total };
}

export function findById(
  client: DbClient,
  entityId: number,
  id: number,
): Promise<Flag | null> {
  return client.flag.findFirst({ where: { id, entityId } });
}

export function findByEntityAndKeyIncludingDeleted(
  client: DbClient,
  entityId: number,
  key: string,
): Promise<Flag | null> {
  return client.flag.findUnique({
    where: { entityId_key: { entityId, key } },
  });
}

export function create(
  client: DbClient,
  input: CreateFlagInput,
): Promise<Flag> {
  return client.flag.create({
    data: {
      entityId: input.entityId,
      key: input.key,
      name: input.name,
      description: input.description,
      type: input.type,
      updatedBy: input.updatedBy,
    },
  });
}

export function update(
  client: DbClient,
  id: number,
  input: UpdateFlagInput,
): Promise<Flag> {
  return client.flag.update({
    where: { id },
    data: {
      name: input.name,
      description: input.description,
      updatedBy: input.updatedBy,
    },
  });
}

export function softDelete(
  client: DbClient,
  id: number,
  updatedBy: number,
): Promise<Flag> {
  return client.flag.update({
    where: { id },
    data: { deletedAt: new Date(), updatedBy },
  });
}

export function restore(
  client: DbClient,
  id: number,
  updatedBy: number,
): Promise<Flag> {
  return client.flag.update({
    where: { id },
    data: { deletedAt: null, updatedBy },
  });
}

export async function purge(client: DbClient, id: number): Promise<void> {
  await client.flag.delete({ where: { id } });
}
