import { z } from "zod";

import { permissionSchema } from "@/lib/permissions";

export const availableAccessQuerySchema = z.object({
  permission: permissionSchema.optional(),
});
