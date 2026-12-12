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

const router = Router();

router.post(
  "/:coffeeShopId/members",
  authenticateToken,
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
  updateRole
);

router.delete(
  "/:coffeeShopId/members/:memberId",
  authenticateToken,
  removeMember
);

export default router;