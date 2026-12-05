import { adminOnly, scoped, secureRouter } from "@/lib/authorization";
import { asyncHandler, validateQuery } from "@/middleware";

import { getAvailableAccess, getRoles } from "./access.controller";
import { availableAccessQuerySchema } from "./access.validator";

const secure = secureRouter();

export const accessRouter = secure.router;

secure.get(
  "/available",
  scoped,
  validateQuery(availableAccessQuerySchema),
  asyncHandler(getAvailableAccess),
);
secure.get("/roles", adminOnly, asyncHandler(getRoles));
