import type { Prisma } from "@/generated/prisma/client";

import type { DbClient } from "../types";
import type {
  CreateFlagVariantInput,
  FlagVariant,
  FlagVariantUsage,
} from "./flag-variant.types";

export function findByFlag(
  client: DbClient,
  flagId: number,
): Promise<FlagVariant[]> {
  return client.flagVariant.findMany({
    where: { flagId },
    orderBy: { id: "asc" },
  });
}

export function findById(
  client: DbClient,
  flagId: number,
  id: number,
): Promise<FlagVariant | null> {
  return client.flagVariant.findFirst({ where: { id, flagId } });
}

export function create(
  client: DbClient,
  input: CreateFlagVariantInput,
): Promise<FlagVariant> {
  return client.flagVariant.create({
    data: { flagId: input.flagId, key: input.key, value: input.value },
  });
}

export function updateValue(
  client: DbClient,
  id: number,
  value: Prisma.InputJsonValue,
): Promise<FlagVariant> {
  return client.flagVariant.update({ where: { id }, data: { value } });
}

export async function remove(client: DbClient, id: number): Promise<void> {
  await client.flagVariant.delete({ where: { id } });
}

export async function findUsage(
  client: DbClient,
  id: number,
): Promise<FlagVariantUsage> {
  const [environments, rules] = await Promise.all([
    client.flagEnvironment.count({
      where: { OR: [{ defaultVariantId: id }, { offVariantId: id }] },
    }),
    client.flagRule.count({ where: { serveVariantId: id } }),
  ]);

  return { environments, rules };
}
