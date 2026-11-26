import { pool } from "../database";
import { AppError } from "./errors";

export async function assertMemberInWorkspace(
    memberId: number | null | undefined,
    workspaceId: number
): Promise<number | null> {
    if (memberId == null) return null;

    const { rows } = await pool.query(
        `SELECT id FROM workspace_members WHERE id = $1 AND workspace_id = $2`,
        [memberId, workspaceId]
    );
    if (!rows.length) {
        throw new AppError(400, "Membro não faz parte deste espaço");
    }
    return memberId;
}
