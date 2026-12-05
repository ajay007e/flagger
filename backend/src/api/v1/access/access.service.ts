import { prisma } from "@/config/db";
import {
  resolvePermissionScope,
  resolveScope,
  toIdFilter,
  type AccessUser,
} from "@/lib/authorization";
import type { Permission } from "@/lib/permissions";
import { entityRepository } from "@/repositories/entity";
import { environmentRepository } from "@/repositories/environment";
import { projectRepository } from "@/repositories/project";
import { roleRepository } from "@/repositories/role";

import type { AvailableAccess, AvailableItem } from "./access.types";

function toItem({ id, key, name }: AvailableItem): AvailableItem {
  return { id, key, name };
}

export async function getAvailableAccess(
  user: AccessUser,
  permission?: Permission,
): Promise<AvailableAccess> {
  if (permission) return getAccessForPermission(user, permission);

  const [projectScope, environmentScope] = await Promise.all([
    resolveScope(user, "flag:read", "projectId"),
    resolveScope(user, "flag:read", "environmentId"),
  ]);

  const [projects, environments] = await Promise.all([
    projectRepository.findVisible(prisma, toIdFilter(projectScope)),
    environmentRepository.findAll(prisma, {
      includeDeleted: false,
      ids: toIdFilter(environmentScope),
    }),
  ]);

  return {
    projects: projects.map(toItem),
    environments: environments.map(toItem),
  };
}

async function getAccessForPermission(
  user: AccessUser,
  permission: Permission,
): Promise<AvailableAccess> {
  const scope = await resolvePermissionScope(user, permission);

  const [projects, environments] = await Promise.all([
    projectRepository.findVisible(prisma, toIdFilter(scope.projects)),
    environmentRepository.findAll(prisma, {
      includeDeleted: false,
      ids: toIdFilter(scope.environments),
    }),
  ]);
  const entities = await entityRepository.findActiveByProjects(
    prisma,
    projects.map((project) => project.id),
  );

  return {
    projects: projects.map((project) => {
      const allowed = scope.entities(project.id);

      return {
        ...toItem(project),
        entities: entities
          .filter(
            (entity) =>
              entity.projectId === project.id &&
              (allowed === "all" || allowed.includes(entity.id)),
          )
          .map(toItem),
      };
    }),
    environments: environments.map(toItem),
  };
}

export async function getAvailableRoles(): Promise<AvailableItem[]> {
  const roles = await roleRepository.findAll(prisma, { includeDeleted: false });

  return roles.map(({ id, key, name, description }) => ({
    id,
    key,
    name,
    description,
  }));
}
