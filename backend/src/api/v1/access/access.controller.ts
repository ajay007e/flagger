import type { Request, Response } from "express";

import { getCurrentUser } from "@/lib/auth";

import * as accessService from "./access.service";
import type { AvailableAccessQuery } from "./access.types";

export async function getAvailableAccess(
  req: Request,
  res: Response,
): Promise<void> {
  const { permission } = req.query as unknown as AvailableAccessQuery;
  const data = await accessService.getAvailableAccess(
    getCurrentUser(res),
    permission,
  );

  res.json({ success: true, data });
}

export async function getRoles(_req: Request, res: Response): Promise<void> {
  const data = await accessService.getAvailableRoles();

  res.json({ success: true, data });
}
