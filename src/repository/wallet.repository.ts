import { CreateWalletRequest, UpdateWalletRequest, UpdateWalletValueRequest, Wallet } from "../types/Wallet";
import { pool } from "../database";
import { toCamel, toCamelMany } from "../utils/case";
import { PaymentMethodRepository } from "./paymentMethod.repository";

export class WalletRepository {

    async getById(id: number, workspaceId: number): Promise<Wallet | undefined> {
        const { rows } = await pool.query(`
            SELECT * FROM wallets
            WHERE id = $1 AND workspace_id = $2 AND deleted_at IS NULL
            `, [id, workspaceId]
        );
        return toCamel(rows[0]);
    }

    async getWallets(workspaceId: number, memberId?: number): Promise<Wallet[]> {
        const params: (number | null)[] = [workspaceId, memberId ?? null];
        const { rows } = await pool.query(`
            SELECT *
            FROM wallets
            WHERE workspace_id = $1 AND deleted_at IS NULL
            AND ($2::int IS NULL OR member_id = $2)
            ORDER BY id DESC
            `, params
        );
        return toCamelMany(rows);
    }

    async createWallet(data: CreateWalletRequest): Promise<Wallet> {
        const { rows } = await pool.query(`
            INSERT INTO wallets
            (name, balance, workspace_id, member_id)
            VALUES ($1, $2, $3, $4)
            RETURNING *
            `, [data.name, data.balance, data.workspaceId, data.memberId ?? null]
        );
        return toCamel(rows[0]);
    }

    async updateWalletValue(data: UpdateWalletValueRequest): Promise<Wallet> {
        const operator = data.operation === "expense" ? '-' : '+';

        const { rows } = await pool.query(`
            UPDATE wallets
            SET balance = balance ${operator} $1
            WHERE id = $2
            RETURNING *
            `, [data.amount, data.id]
        );
        return toCamel(rows[0]);
    }

    async updateWallet(data: UpdateWalletRequest): Promise<Wallet> {
        const { rows } = await pool.query(`
            UPDATE wallets
            SET name = $1, balance = $2, member_id = $3
            WHERE id = $4
            RETURNING *
            `, [data.name, data.balance, data.memberId ?? null, data.id]
        );
        return toCamel(rows[0]);
    }

    async deleteWallet(id: number): Promise<Wallet | undefined> {
        const client = await pool.connect();
        const paymentMethods = new PaymentMethodRepository();
        const deletedAt = new Date().toISOString();
        try {
            await client.query("BEGIN");
            await paymentMethods.softDeleteByWallet(id, client, deletedAt);
            const { rows } = await client.query(`
                UPDATE wallets
                SET deleted_at = $2
                WHERE id = $1 AND deleted_at IS NULL
                RETURNING *
                `, [id, deletedAt]
            );
            await client.query("COMMIT");
            return rows[0] ? toCamel(rows[0]) : undefined;
        } catch (err) {
            await client.query("ROLLBACK");
            throw err;
        } finally {
            client.release();
        }
    }

    async restoreWallet(id: number, workspaceId: number): Promise<Wallet | undefined> {
        const { rows } = await pool.query(`
            WITH target AS (
                SELECT id, deleted_at
                FROM wallets
                WHERE id = $1 AND workspace_id = $2 AND deleted_at IS NOT NULL
            ),
            restored_methods AS (
                UPDATE payment_methods pm
                SET deleted_at = NULL
                FROM target
                WHERE pm.wallet_id = target.id
                AND pm.deleted_at = target.deleted_at
                RETURNING pm.id
            ),
            restored_wallet AS (
                UPDATE wallets w
                SET deleted_at = NULL
                FROM target
                WHERE w.id = target.id
                RETURNING w.*
            )
            SELECT * FROM restored_wallet
            WHERE (SELECT count(*) FROM restored_methods) >= 0
            `, [id, workspaceId]
        );
        return rows[0] ? toCamel(rows[0]) : undefined;
    }
}