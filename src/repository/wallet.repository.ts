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

    async getWallets(workspaceId: number): Promise<Wallet[]> {
        const { rows } = await pool.query(`
            SELECT *
            FROM wallets
            WHERE workspace_id = $1 AND deleted_at IS NULL
            ORDER BY id DESC
            `, [workspaceId]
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

    async deleteWallet(id: number): Promise<Wallet> {
        const client = await pool.connect();
        const paymentMethods = new PaymentMethodRepository();
        try {
            await client.query("BEGIN");
            await paymentMethods.softDeleteByWallet(id, client);
            const { rows } = await client.query(`
                UPDATE wallets
                SET deleted_at = now()
                WHERE id = $1
                RETURNING *
                `, [id]
            );
            await client.query("COMMIT");
            return toCamel(rows[0]);
        } catch (err) {
            await client.query("ROLLBACK");
            throw err;
        } finally {
            client.release();
        }
    }
}