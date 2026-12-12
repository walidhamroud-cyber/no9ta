import { Router } from "express";

import {
  addMember,
  getMembers,
  updateRole,
  removeMember,
} from "../controllers/member.controller.js";

import {
  authenticateToken,
} from "../middlewares/auth.middleware.js";

import { validateBody } from "../middlewares/validate.middleware.js";
import {
  addMemberSchema,
  updateMemberRoleSchema,
} from "../validation/schemas.js";

const router = Router();

router.post(
  "/:coffeeShopId/members",
  authenticateToken,
  validateBody(addMemberSchema),
  addMember
);

router.get(
  "/:coffeeShopId/members",
  authenticateToken,
  getMembers
);

router.patch(
  "/:coffeeShopId/members/:memberId",
  authenticateToken,
  validateBody(updateMemberRoleSchema),
  updateRole
);

router.delete(
  "/:coffeeShopId/members/:memberId",
  authenticateToken,
  removeMember
);

export default router;