import type { NextFunction, Request, Response } from "express";
import { isFeatureEnabled } from "../env";

export type LaunchFeature =
  | "liveFilings"
  | "productionMl"
  | "autonomousAgents"
  | "complexOrganizations";

export function requireFeature(feature: LaunchFeature) {
  return (_req: Request, res: Response, next: NextFunction): void => {
    if (!isFeatureEnabled(feature)) {
      res.status(503).json({
        ok: false,
        error: {
          code: "FEATURE_NOT_ENABLED",
          message: `${feature} is not enabled for this deployment`,
        },
      });
      return;
    }
    next();
  };
}

export function featureStatus(): Record<LaunchFeature, boolean> {
  return {
    liveFilings: isFeatureEnabled("liveFilings"),
    productionMl: isFeatureEnabled("productionMl"),
    autonomousAgents: isFeatureEnabled("autonomousAgents"),
    complexOrganizations: isFeatureEnabled("complexOrganizations"),
  };
}
