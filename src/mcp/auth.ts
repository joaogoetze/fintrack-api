import { Request } from "express";
import { apiTokenService } from "./services";
import { McpContext } from "./context";
import { AppError } from "../utils/errors";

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
    return {
        userId: row.userId,
        workspaceId: row.workspaceId,
        tokenId: row.id,
    };
}
