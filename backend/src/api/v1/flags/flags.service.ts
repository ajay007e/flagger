import { prisma } from "@/config/db";
import {
  ACTOR_TYPES,
  OUTCOMES,
  writeAuditLog,
  type RequestMeta,
} from "@/lib/audit";
import { AppError, ERROR_CODES } from "@/lib/errors";
import { entityRepository } from "@/repositories/entity";
import { flagRepository } from "@/repositories/flag";
import { flagVariantRepository } from "@/repositories/flag-variant";
import { projectRepository } from "@/repositories/project";

import { FLAG_ACTIONS, FLAG_RESOURCE_TYPE } from "./flags.constants";
import type { CreateFlagBody, FlagWithVariants } from "./flags.types";
import { buildVariants, flagAuditShape } from "./flags.utils";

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
