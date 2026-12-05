import type { DbClient } from "../types";
import type {
  CreateFlagEnvironmentInput,
  FlagEnvironment,
  FlagEnvironmentWithEnvironment,
  UpdateFlagEnvironmentInput,
} from "./flag-environment.types";

export function findByFlag(
  client: DbClient,
  flagId: number,
): Promise<FlagEnvironment[]> {
  return client.flagEnvironment.findMany({
    where: { flagId },
    orderBy: { id: "asc" },
  });
}

export function findByFlagAndEnvironment(
  client: DbClient,
  flagId: number,
  environmentId: number,
): Promise<FlagEnvironment | null> {
  return client.flagEnvironment.findUnique({
    where: { flagId_environmentId: { flagId, environmentId } },
  });
}

export function create(
  client: DbClient,
  input: CreateFlagEnvironmentInput,
): Promise<FlagEnvironment> {
  return client.flagEnvironment.create({
    data: {
      flagId: input.flagId,
      environmentId: input.environmentId,
      enabled: input.enabled,
      defaultVariantId: input.defaultVariantId,
      offVariantId: input.offVariantId,
    },
  });
}

export function update(
  client: DbClient,
  id: number,
  input: UpdateFlagEnvironmentInput,
): Promise<FlagEnvironment> {
  return client.flagEnvironment.update({
    where: { id },
    data: {
      enabled: input.enabled,
      defaultVariantId: input.defaultVariantId,
      offVariantId: input.offVariantId,
      version: input.version,
    },
  });
}

export async function remove(client: DbClient, id: number): Promise<void> {
  await client.flagEnvironment.delete({ where: { id } });
}

export async function lockById(client: DbClient, id: number): Promise<void> {
  await client.$queryRaw`SELECT id FROM flag_environments WHERE id = ${id} FOR UPDATE`;
}

export function countByFlag(client: DbClient, flagId: number): Promise<number> {
  return client.flagEnvironment.count({ where: { flagId } });
}

export function findByFlags(
  client: DbClient,
  flagIds: readonly number[],
): Promise<FlagEnvironment[]> {
  return client.flagEnvironment.findMany({
    where: { flagId: { in: [...flagIds] } },
  });
}

export function findByFlagWithEnvironment(
  client: DbClient,
  flagId: number,
): Promise<FlagEnvironmentWithEnvironment[]> {
  return client.flagEnvironment.findMany({
    where: { flagId, environment: { deletedAt: null } },
    include: { environment: { select: { key: true, name: true } } },
    orderBy: [{ environment: { sortOrder: "asc" } }, { environmentId: "asc" }],
  });
}
