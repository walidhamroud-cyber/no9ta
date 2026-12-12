import type { Response } from "express";

import type { AuthRequest } from "../middlewares/auth.middleware.js";

import {
  addCoffeeShopMember,
  getCoffeeShopMembers,
  updateMemberRole,
  removeCoffeeShopMember,
} from "../services/member.service.js";

export async function addMember(
  req: AuthRequest,
  res: Response
) {
  try {
    if (!req.user) {
      return res.status(401).json({
        message: "Authentication required",
      });
    }

    const { coffeeShopId } = req.params;

    const {
      email,
      role,
    } = req.body;

    if (!coffeeShopId) {
      return res.status(400).json({
        message: "Coffee shop ID is required",
      });
    }

    if (!email || !email.trim()) {
      return res.status(400).json({
        message: "Email is required",
      });
    }

    if (
      role !== "MANAGER" &&
      role !== "STAFF"
    ) {
      return res.status(400).json({
        message:
          "Role must be MANAGER or STAFF",
      });
    }

    const membership =
      await addCoffeeShopMember(
        req.user.userId,
        coffeeShopId,
        {
          email,
          role,
        }
      );

    return res.status(201).json({
      message: "Member added successfully",
      membership,
    });
  } catch (error) {
    if (
      error instanceof Error &&
      error.message === "USER_NOT_FOUND"
    ) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    if (
      error instanceof Error &&
      error.message === "ALREADY_MEMBER"
    ) {
      return res.status(409).json({
        message:
          "User is already a member of this coffee shop",
      });
    }

    if (
      error instanceof Error &&
      error.message === "NOT_MEMBER"
    ) {
      return res.status(403).json({
        message:
          "You are not a member of this coffee shop",
      });
    }

    if (
      error instanceof Error &&
      error.message === "FORBIDDEN"
    ) {
      return res.status(403).json({
        message:
          "Only the owner can add members",
      });
    }

    console.error(error);

    return res.status(500).json({
      message: "Internal server error",
    });
  }
}
export async function getMembers(
  req: AuthRequest,
  res: Response
) {
  try {
    if (!req.user) {
      return res.status(401).json({
        message: "Authentication required",
      });
    }

    const { coffeeShopId } = req.params;

    if (!coffeeShopId) {
      return res.status(400).json({
        message: "Coffee shop ID is required",
      });
    }

    const members = await getCoffeeShopMembers(
      req.user.userId,
      coffeeShopId
    );

    return res.status(200).json({
      members,
    });
  } catch (error) {
    if (
      error instanceof Error &&
      error.message === "NOT_MEMBER"
    ) {
      return res.status(403).json({
        message:
          "You are not a member of this coffee shop",
      });
    }

    console.error(error);

    return res.status(500).json({
      message: "Internal server error",
    });
  }
}
export async function updateRole(
  req: AuthRequest,
  res: Response
) {
  try {
    if (!req.user) {
      return res.status(401).json({
        message: "Authentication required",
      });
    }

    const {
      coffeeShopId,
      memberId,
    } = req.params;

    const { role } = req.body;

    if (!coffeeShopId || !memberId) {
      return res.status(400).json({
        message:
          "Coffee shop ID and member ID are required",
      });
    }

    if (
      role !== "MANAGER" &&
      role !== "STAFF"
    ) {
      return res.status(400).json({
        message:
          "Role must be MANAGER or STAFF",
      });
    }

    const membership = await updateMemberRole(
      req.user.userId,
      coffeeShopId,
      memberId,
      role
    );

    return res.status(200).json({
      message: "Member role updated successfully",
      membership,
    });
  } catch (error) {
    if (
      error instanceof Error &&
      error.message === "MEMBER_NOT_FOUND"
    ) {
      return res.status(404).json({
        message: "Member not found",
      });
    }

    if (
      error instanceof Error &&
      error.message === "CANNOT_CHANGE_OWNER"
    ) {
      return res.status(400).json({
        message:
          "Owner role cannot be changed",
      });
    }

    if (
      error instanceof Error &&
      error.message === "NOT_MEMBER"
    ) {
      return res.status(403).json({
        message:
          "You are not a member of this coffee shop",
      });
    }

    if (
      error instanceof Error &&
      error.message === "FORBIDDEN"
    ) {
      return res.status(403).json({
        message:
          "Only the owner can change member roles",
      });
    }

    console.error(error);

    return res.status(500).json({
      message: "Internal server error",
    });
  }
}
export async function removeMember(
  req: AuthRequest,
  res: Response
) {
  try {
    if (!req.user) {
      return res.status(401).json({
        message: "Authentication required",
      });
    }

    const {
      coffeeShopId,
      memberId,
    } = req.params;

    if (!coffeeShopId || !memberId) {
      return res.status(400).json({
        message:
          "Coffee shop ID and member ID are required",
      });
    }

    await removeCoffeeShopMember(
      req.user.userId,
      coffeeShopId,
      memberId
    );

    return res.status(200).json({
      message: "Member removed successfully",
    });
  } catch (error) {
    if (
      error instanceof Error &&
      error.message === "MEMBER_NOT_FOUND"
    ) {
      return res.status(404).json({
        message: "Member not found",
      });
    }

    if (
      error instanceof Error &&
      error.message === "CANNOT_REMOVE_OWNER"
    ) {
      return res.status(400).json({
        message: "Owner cannot be removed",
      });
    }

    if (
      error instanceof Error &&
      error.message === "NOT_MEMBER"
    ) {
      return res.status(403).json({
        message:
          "You are not a member of this coffee shop",
      });
    }

    if (
      error instanceof Error &&
      error.message === "FORBIDDEN"
    ) {
      return res.status(403).json({
        message:
          "Only the owner can remove members",
      });
    }

    console.error(error);

    return res.status(500).json({
      message: "Internal server error",
    });
  }
}