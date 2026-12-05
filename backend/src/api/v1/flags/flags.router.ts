import { ANY, requires, scoped, secureRouter } from "@/lib/authorization";
import {
  asyncHandler,
  validateBody,
  validateParams,
  validateQuery,
} from "@/middleware";

import {
  getFlag,
  getFlags,
  postFlag,
  patchFlag,
  deleteFlag,
  postRestoreFlag,
} from "./flags.controller";
import {
  createFlagSchema,
  flagCollectionParamsSchema,
  flagParamsSchema,
  listFlagsQuerySchema,
  updateFlagSchema,
} from "./flags.validator";

const secure = secureRouter({ mergeParams: true });

export const flagsRouter = secure.router;

secure.post(
  "/",
  requires("flag:create", (req) => ({
    projectId: Number(req.params.projectId),
    entityId: Number(req.params.entityId),
    environmentId: ANY,
  })),
  validateParams(flagCollectionParamsSchema),
  validateBody(createFlagSchema),
  asyncHandler(postFlag),
);

secure.get(
  "/",
  scoped,
  validateParams(flagCollectionParamsSchema),
  validateQuery(listFlagsQuerySchema),
  asyncHandler(getFlags),
);
secure.get(
  "/:flagId",
  scoped,
  validateParams(flagParamsSchema),
  asyncHandler(getFlag),
);

secure.patch(
  "/:flagId",
  requires("flag:update", (req) => ({
    projectId: Number(req.params.projectId),
    entityId: Number(req.params.entityId),
    environmentId: ANY,
  })),
  validateParams(flagParamsSchema),
  validateBody(updateFlagSchema),
  asyncHandler(patchFlag),
);

const onFlagDelete = requires("flag:delete", (req) => ({
  projectId: Number(req.params.projectId),
  entityId: Number(req.params.entityId),
  environmentId: ANY,
}));

secure.delete(
  "/:flagId",
  onFlagDelete,
  validateParams(flagParamsSchema),
  asyncHandler(deleteFlag),
);
secure.post(
  "/:flagId/restore",
  onFlagDelete,
  validateParams(flagParamsSchema),
  asyncHandler(postRestoreFlag),
);
