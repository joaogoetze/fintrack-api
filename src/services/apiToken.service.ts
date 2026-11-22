import { AuthRepository } from "../repository/auth.repository";
import { ApiTokenRepository } from "../repository/apiToken.repository";
import { ApiTokenListItem, CreatedApiToken, WorkspaceApiTokenRow } from "../types/ApiToken";
import { apiTokenDisplayPrefix, generateApiToken, hashApiToken } from "../utils/apiToken";
import { AppError } from "../utils/errors";

function toListItem(row: WorkspaceApiTokenRow): ApiTokenListItem {
    return {
        id: row.id,
        workspaceId: row.workspaceId,
        userId: row.userId,
        name: row.name,
        tokenPrefix: row.tokenPrefix,
        createdAt: row.createdAt,
        lastUsedAt: row.lastUsedAt ?? null,
    };
}

export class ApiTokenService {
    constructor(
        private apiTokenRepository: ApiTokenRepository,
        private authRepository: AuthRepository
    ) {}

    private async assertMember(userId: number, workspaceId: number): Promise<void> {
        const hasAccess = await this.authRepository.isUserInWorkspace(userId, workspaceId);
        if (!hasAccess) {
            throw new AppError(403, "Acesso negado para este espaço");
        }
    }

    async listMyTokens(workspaceId: number, userId: number): Promise<ApiTokenListItem[]> {
        await this.assertMember(userId, workspaceId);
        const rows = await this.apiTokenRepository.listActiveByUser(workspaceId, userId);
        return rows.map(toListItem);
    }

    async createToken(workspaceId: number, userId: number, name: string): Promise<CreatedApiToken> {
        await this.assertMember(userId, workspaceId);
        const token = generateApiToken();
        const row = await this.apiTokenRepository.create({
            workspaceId,
            userId,
            name,
            tokenPrefix: apiTokenDisplayPrefix(token),
            tokenHash: hashApiToken(token),
        });
        return { ...toListItem(row), token };
    }

    async revokeToken(workspaceId: number, userId: number, id: number): Promise<void> {
        await this.assertMember(userId, workspaceId);
        const revoked = await this.apiTokenRepository.revokeOwned(id, workspaceId, userId);
        if (!revoked) {
            throw new AppError(404, "Token não encontrado");
        }
    }

    async resolveActiveToken(plainToken: string): Promise<WorkspaceApiTokenRow> {
        const row = await this.apiTokenRepository.findActiveByHash(hashApiToken(plainToken));
        if (!row) {
            throw new AppError(401, "Token inválido ou revogado");
        }
        const hasAccess = await this.authRepository.isUserInWorkspace(row.userId, row.workspaceId);
        if (!hasAccess) {
            throw new AppError(403, "Acesso negado para este espaço");
        }
        return row;
    }

    touchLastUsed(id: number): void {
        this.apiTokenRepository.touchLastUsed(id).catch((err) => {
            console.error("Falha ao atualizar last_used_at do token de API:", err);
        });
    }
}
