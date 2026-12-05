import { ANY, requires, secureRouter } from "@/lib/authorization";
import { asyncHandler, validateBody, validateParams } from "@/middleware";

import { postFlag } from "./flags.controller";
import {
  createFlagSchema,
  flagCollectionParamsSchema,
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
