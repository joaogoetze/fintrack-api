import { Router } from "express";
import { AuthController } from "../controllers/auth.controller";
import { ApiTokenController } from "../controllers/apiToken.controller";
import { ApiTokenService } from "../services/apiToken.service";
import { ApiTokenRepository } from "../repository/apiToken.repository";
import { AuthRepository } from "../repository/auth.repository";
import { authMiddleware } from "../middlewares/auth.middleware";

export const authRoutes = Router();
const authController = new AuthController();
const apiTokenController = new ApiTokenController(
    new ApiTokenService(new ApiTokenRepository(), new AuthRepository())
);

authRoutes.post("/google", (req, res) => authController.googleLogin(req, res));
authRoutes.get("/me", authMiddleware, (req, res) => authController.getMe(req, res));

authRoutes.post("/workspaces", authMiddleware, (req, res) => authController.createWorkspace(req, res));
authRoutes.put("/workspaces/:workspaceId", authMiddleware, (req, res) => authController.updateWorkspace(req, res));
authRoutes.patch("/workspaces/:workspaceId", authMiddleware, (req, res) => authController.updateWorkspace(req, res));
authRoutes.get("/workspaces/:workspaceId/members", authMiddleware, (req, res) => authController.getWorkspaceMembers(req, res));
authRoutes.delete("/workspaces/:workspaceId/members/:userId", authMiddleware, (req, res) => authController.removeWorkspaceMember(req, res));
authRoutes.post("/workspaces/:workspaceId/invites", authMiddleware, (req, res) => authController.inviteUser(req, res));
authRoutes.get("/invites/stream", authMiddleware, (req, res) => authController.streamInvites(req, res));
authRoutes.get("/invites", authMiddleware, (req, res) => authController.getMyInvites(req, res));
authRoutes.post("/invites/:inviteId/accept", authMiddleware, (req, res) => authController.acceptInvite(req, res));
authRoutes.post("/invites/:inviteId/reject", authMiddleware, (req, res) => authController.rejectInvite(req, res));

authRoutes.get("/workspaces/:workspaceId/api-tokens", authMiddleware, (req, res) => apiTokenController.listMyTokens(req, res));
authRoutes.post("/workspaces/:workspaceId/api-tokens", authMiddleware, (req, res) => apiTokenController.createToken(req, res));
authRoutes.delete("/workspaces/:workspaceId/api-tokens/:id", authMiddleware, (req, res) => apiTokenController.revokeToken(req, res));
