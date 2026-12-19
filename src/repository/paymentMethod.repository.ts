import { PoolClient } from "pg";
import { pool } from "../database";
import { toCamel, toCamelMany } from "../utils/case";
import {
    CreatePaymentMethodRequest,
    PaymentMethod,
    UpdatePaymentMethodRequest,
} from "../types/PaymentMethod";

function normalize(row: PaymentMethod): PaymentMethod {
    return {
        ...row,
        kind: row.kind === "invoice" || row.kind === "investment" ? row.kind : "immediate",
        closingDay: row.closingDay ?? null,
        dueDay: row.dueDay ?? null,
        walletMemberId: row.walletMemberId ?? null,
        walletId: row.walletId ?? null,
    };
}

export class PaymentMethodRepository {
    async getPaymentMethods(workspaceId: number, memberId?: number): Promise<PaymentMethod[]> {
        const { rows } = await pool.query(`
            SELECT pm.*, w.name AS wallet_name, w.member_id AS wallet_member_id
            FROM payment_methods pm
            LEFT JOIN wallets w ON w.id = pm.wallet_id
            WHERE pm.workspace_id = $1 AND pm.deleted_at IS NULL
            AND ($2::int IS NULL OR w.member_id = $2)
            ORDER BY pm.name ASC
            `, [workspaceId, memberId ?? null]
        );
        return toCamelMany(rows).map(normalize);
    }

    async getById(id: number, workspaceId: number): Promise<PaymentMethod | undefined> {
        const { rows } = await pool.query(`
            SELECT pm.*, w.name AS wallet_name, w.member_id AS wallet_member_id
            FROM payment_methods pm
            LEFT JOIN wallets w ON w.id = pm.wallet_id
            WHERE pm.id = $1 AND pm.workspace_id = $2 AND pm.deleted_at IS NULL
            `, [id, workspaceId]
        );
        return rows[0] ? normalize(toCamel(rows[0])) : undefined;
    }

    async findActiveByName(name: string, workspaceId: number): Promise<PaymentMethod | undefined> {
        const { rows } = await pool.query(`
            SELECT pm.*, w.name AS wallet_name, w.member_id AS wallet_member_id
            FROM payment_methods pm
            LEFT JOIN wallets w ON w.id = pm.wallet_id
            WHERE pm.workspace_id = $1
            AND pm.deleted_at IS NULL
            AND lower(pm.name) = lower($2)
            `, [workspaceId, name]
        );
        return rows[0] ? normalize(toCamel(rows[0])) : undefined;
    }

    async createPaymentMethod(data: CreatePaymentMethodRequest): Promise<PaymentMethod> {
        const { rows } = await pool.query(`
            INSERT INTO payment_methods (name, wallet_id, workspace_id, kind, closing_day, due_day)
            VALUES ($1, $2, $3, $4, $5, $6)
            RETURNING *
            `, [data.name, data.kind === "investment" ? null : data.walletId, data.workspaceId, data.kind ?? "immediate", data.closingDay ?? null, data.dueDay ?? null]
        );
        const created = toCamel(rows[0]) as PaymentMethod;
        const full = await this.getById(created.id, data.workspaceId);
        return full ?? created;
    }

    async updatePaymentMethod(data: UpdatePaymentMethodRequest, workspaceId: number): Promise<PaymentMethod | undefined> {
        const { rows } = await pool.query(`
            UPDATE payment_methods
            SET name = $1, kind = $2, closing_day = $3, due_day = $4
            WHERE id = $5 AND workspace_id = $6 AND deleted_at IS NULL
            RETURNING id
            `, [data.name, data.kind ?? "immediate", data.closingDay ?? null, data.dueDay ?? null, data.id, workspaceId]
        );
        if (!rows[0]) return undefined;
        return this.getById(data.id, workspaceId);
    }

    async deletePaymentMethod(id: number, workspaceId: number): Promise<PaymentMethod | undefined> {
        const existing = await this.getById(id, workspaceId);
        if (!existing) return undefined;
        await pool.query(`
            UPDATE payment_methods
            SET deleted_at = now()
            WHERE id = $1 AND workspace_id = $2 AND deleted_at IS NULL
            `, [id, workspaceId]
        );
        return existing;
    }

    async getDeletedById(id: number, workspaceId: number): Promise<PaymentMethod | undefined> {
        const { rows } = await pool.query(`
            SELECT pm.*, w.name AS wallet_name, w.member_id AS wallet_member_id
            FROM payment_methods pm
            LEFT JOIN wallets w ON w.id = pm.wallet_id
            WHERE pm.id = $1 AND pm.workspace_id = $2 AND pm.deleted_at IS NOT NULL
            `, [id, workspaceId]
        );
        return rows[0] ? normalize(toCamel(rows[0])) : undefined;
    }

    async restorePaymentMethod(id: number, workspaceId: number): Promise<PaymentMethod | undefined> {
        const { rows } = await pool.query(`
            UPDATE payment_methods
            SET deleted_at = NULL
            WHERE id = $1 AND workspace_id = $2 AND deleted_at IS NOT NULL
            RETURNING id
            `, [id, workspaceId]
        );
        if (!rows[0]) return undefined;
        return this.getById(id, workspaceId);
    }

    async softDeleteByWallet(walletId: number, client: PoolClient, deletedAt: string): Promise<void> {
        await client.query(`
            UPDATE payment_methods
            SET deleted_at = $2
            WHERE wallet_id = $1 AND deleted_at IS NULL
            `, [walletId, deletedAt]
        );
    }
}
