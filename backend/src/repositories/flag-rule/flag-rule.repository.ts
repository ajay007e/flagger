import type { DbClient } from "../types";
import type { FlagRule, FlagRuleInput } from "./flag-rule.types";

export function findByFlagEnvironment(
  client: DbClient,
  flagEnvironmentId: number,
): Promise<FlagRule[]> {
  return client.flagRule.findMany({
    where: { flagEnvironmentId },
    orderBy: [{ position: "asc" }, { id: "asc" }],
  });
}

export async function replaceSet(
  client: DbClient,
  flagEnvironmentId: number,
  rules: readonly FlagRuleInput[],
): Promise<FlagRule[]> {
  await client.flagRule.deleteMany({ where: { flagEnvironmentId } });

  if (rules.length > 0) {
    await client.flagRule.createMany({
      data: rules.map((rule, position) => ({
        flagEnvironmentId,
        position,
        name: rule.name,
        conditions: rule.conditions,
        serveVariantId: rule.serveVariantId,
        rollout: rule.rollout ?? undefined,
        bucketBy: rule.bucketBy,
      })),
    });
  }

  return findByFlagEnvironment(client, flagEnvironmentId);
}
