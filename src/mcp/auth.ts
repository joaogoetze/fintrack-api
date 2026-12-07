import { Request } from "express";
import { AuthRepository } from "../repository/auth.repository";
import { AppError } from "../utils/errors";
import { apiTokenService } from "./services";
import { McpContext } from "./context";

const authRepository = new AuthRepository();

export async function resolveMcpAuth(req: Request): Promise<McpContext> {
    const authHeader = req.headers.authorization;
    if (!authHeader) {
        throw new AppError(401, "Token de API não fornecido");
    }

    const parts = authHeader.split(" ");
    if (parts.length !== 2 || parts[0] !== "Bearer") {
        throw new AppError(401, "Formato de token inválido");
    }

    const token = parts[1];
    if (!token.startsWith("ftk_")) {
        throw new AppError(401, "Token de API inválido");
    }

    const row = await apiTokenService.resolveActiveToken(token);
    const member = await authRepository.getWorkspaceMember(row.userId, row.workspaceId);
    if (!member) {
        throw new AppError(401, "Este token não está ligado a um membro do espaço");
    }
    return {
        userId: row.userId,
        workspaceId: row.workspaceId,
        tokenId: row.id,
        memberId: member.id,
    };
}
