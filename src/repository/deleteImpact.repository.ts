import { pool } from "../database";
import { toCamel } from "../utils/case";
import { CategoryDeleteImpact, WalletDeleteImpact } from "../types/DeleteImpact";

export class DeleteImpactRepository {
    async getWalletImpact(walletId: number, workspaceId: number): Promise<WalletDeleteImpact> {
        const { rows } = await pool.query(`
            SELECT
                (SELECT COUNT(*)::int FROM payment_methods pm
                    WHERE pm.wallet_id = $1 AND pm.workspace_id = $2 AND pm.deleted_at IS NULL) AS payment_methods,
                (SELECT COUNT(*)::int FROM incomes i
                    WHERE i.wallet_id = $1 AND i.workspace_id = $2 AND i.deleted_at IS NULL) AS incomes,
                (SELECT COUNT(*)::int FROM expenses e
                    WHERE e.workspace_id = $2 AND e.deleted_at IS NULL
                    AND (e.wallet_id = $1 OR e.destination_wallet_id = $1)) AS expenses,
                (SELECT COUNT(*)::int FROM recurring_transactions rt
                    WHERE rt.wallet_id = $1 AND rt.workspace_id = $2 AND rt.deleted_at IS NULL) AS recurring,
                (SELECT COUNT(*)::int FROM transfers t
                    WHERE t.workspace_id = $2
                    AND (t.source_wallet_id = $1 OR t.destination_wallet_id = $1)) AS transfers
            `, [walletId, workspaceId]
        );
        return toCamel(rows[0]);
    }

    async getCategoryImpact(categoryId: number, workspaceId: number): Promise<CategoryDeleteImpact> {
        const { rows } = await pool.query(`
            SELECT
                (SELECT COUNT(*)::int FROM expenses e
                    WHERE e.category_id = $1 AND e.workspace_id = $2 AND e.deleted_at IS NULL) AS expenses,
                (SELECT COUNT(*)::int FROM recurring_transactions rt
                    WHERE rt.category_id = $1 AND rt.workspace_id = $2 AND rt.deleted_at IS NULL) AS recurring
            `, [categoryId, workspaceId]
        );
        return toCamel(rows[0]);
    }
}
