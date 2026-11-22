import { pool } from "../database";
import { WorkspaceApiTokenRow } from "../types/ApiToken";
import { toCamel, toCamelMany } from "../utils/case";

export class ApiTokenRepository {
    async listActiveByUser(workspaceId: number, userId: number): Promise<WorkspaceApiTokenRow[]> {
        const { rows } = await pool.query(
            `SELECT id, workspace_id, user_id, name, token_prefix, created_at, last_used_at, revoked_at
             FROM workspace_api_tokens
             WHERE workspace_id = $1 AND user_id = $2 AND revoked_at IS NULL
             ORDER BY created_at DESC`,
            [workspaceId, userId]
        );
        return toCamelMany(rows);
    }

    async create(data: {
        workspaceId: number;
        userId: number;
        name: string;
        tokenPrefix: string;
        tokenHash: string;
    }): Promise<WorkspaceApiTokenRow> {
        const { rows } = await pool.query(
            `INSERT INTO workspace_api_tokens (workspace_id, user_id, name, token_prefix, token_hash)
             VALUES ($1, $2, $3, $4, $5)
             RETURNING id, workspace_id, user_id, name, token_prefix, created_at, last_used_at, revoked_at`,
            [data.workspaceId, data.userId, data.name, data.tokenPrefix, data.tokenHash]
        );
        return toCamel(rows[0]);
    }

    async revokeOwned(id: number, workspaceId: number, userId: number): Promise<boolean> {
        const { rowCount } = await pool.query(
            `UPDATE workspace_api_tokens
             SET revoked_at = now()
             WHERE id = $1 AND workspace_id = $2 AND user_id = $3 AND revoked_at IS NULL`,
            [id, workspaceId, userId]
        );
        return (rowCount ?? 0) > 0;
    }

    async findActiveByHash(tokenHash: string): Promise<WorkspaceApiTokenRow | null> {
        const { rows } = await pool.query(
            `SELECT id, workspace_id, user_id, name, token_prefix, token_hash, created_at, last_used_at, revoked_at
             FROM workspace_api_tokens
             WHERE token_hash = $1 AND revoked_at IS NULL`,
            [tokenHash]
        );
        return rows.length ? toCamel(rows[0]) : null;
    }

    async touchLastUsed(id: number): Promise<void> {
        await pool.query(
            `UPDATE workspace_api_tokens SET last_used_at = now() WHERE id = $1`,
            [id]
        );
    }
}
