import { ANY, requires, scoped, secureRouter } from "@/lib/authorization";
import {
  asyncHandler,
  validateBody,
  validateParams,
  validateQuery,
} from "@/middleware";

import { getFlag, getFlags, postFlag } from "./flags.controller";
import {
  createFlagSchema,
  flagCollectionParamsSchema,
  flagParamsSchema,
  listFlagsQuerySchema,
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
