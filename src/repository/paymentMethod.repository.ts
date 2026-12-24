import { PoolClient } from "pg";
import { pool } from "../database";
import { toCamel, toCamelMany } from "../utils/case";
import {
    PaymentMethod,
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
            AND ($2::int IS NULL OR pm.kind = 'investment' OR w.member_id = $2)
            ORDER BY CASE WHEN pm.kind = 'investment' THEN 0 ELSE 1 END, w.name ASC NULLS LAST, pm.kind ASC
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

    async findActiveByWalletKind(
        walletId: number,
        kind: "immediate" | "invoice",
        workspaceId: number,
    ): Promise<PaymentMethod | undefined> {
        const { rows } = await pool.query(`
            SELECT pm.*, w.name AS wallet_name, w.member_id AS wallet_member_id
            FROM payment_methods pm
            LEFT JOIN wallets w ON w.id = pm.wallet_id
            WHERE pm.workspace_id = $1
            AND pm.wallet_id = $2
            AND pm.kind = $3
            AND pm.deleted_at IS NULL
            LIMIT 1
            `, [workspaceId, walletId, kind]
        );
        return rows[0] ? normalize(toCamel(rows[0])) : undefined;
    }

    async listActiveByWallet(walletId: number, workspaceId: number): Promise<PaymentMethod[]> {
        const { rows } = await pool.query(`
            SELECT pm.*, w.name AS wallet_name, w.member_id AS wallet_member_id
            FROM payment_methods pm
            LEFT JOIN wallets w ON w.id = pm.wallet_id
            WHERE pm.workspace_id = $1
            AND pm.wallet_id = $2
            AND pm.kind IN ('immediate', 'invoice')
            AND pm.deleted_at IS NULL
            ORDER BY pm.kind ASC
            `, [workspaceId, walletId]
        );
        return toCamelMany(rows).map(normalize);
    }

    async findDeletedByWalletKind(
        walletId: number,
        kind: "immediate" | "invoice",
        workspaceId: number,
    ): Promise<PaymentMethod | undefined> {
        const { rows } = await pool.query(`
            SELECT pm.*, w.name AS wallet_name, w.member_id AS wallet_member_id
            FROM payment_methods pm
            LEFT JOIN wallets w ON w.id = pm.wallet_id
            WHERE pm.workspace_id = $1
            AND pm.wallet_id = $2
            AND pm.kind = $3
            AND pm.deleted_at IS NOT NULL
            ORDER BY pm.deleted_at DESC, pm.id DESC
            LIMIT 1
            `, [workspaceId, walletId, kind]
        );
        return rows[0] ? normalize(toCamel(rows[0])) : undefined;
    }

    async findActiveInvestment(workspaceId: number): Promise<PaymentMethod | undefined> {
        const { rows } = await pool.query(`
            SELECT pm.*, w.name AS wallet_name, w.member_id AS wallet_member_id
            FROM payment_methods pm
            LEFT JOIN wallets w ON w.id = pm.wallet_id
            WHERE pm.workspace_id = $1
            AND pm.kind = 'investment'
            AND pm.deleted_at IS NULL
            ORDER BY pm.id ASC
            LIMIT 1
            `, [workspaceId]
        );
        return rows[0] ? normalize(toCamel(rows[0])) : undefined;
    }

    async findDeletedInvestment(workspaceId: number): Promise<PaymentMethod | undefined> {
        const { rows } = await pool.query(`
            SELECT pm.*, w.name AS wallet_name, w.member_id AS wallet_member_id
            FROM payment_methods pm
            LEFT JOIN wallets w ON w.id = pm.wallet_id
            WHERE pm.workspace_id = $1
            AND pm.kind = 'investment'
            AND pm.deleted_at IS NOT NULL
            ORDER BY pm.deleted_at DESC
            LIMIT 1
            `, [workspaceId]
        );
        return rows[0] ? normalize(toCamel(rows[0])) : undefined;
    }

    async createPaymentMethod(data: {
        name: string;
        walletId?: number | null;
        workspaceId: number;
        kind?: "immediate" | "invoice" | "investment";
        closingDay?: number | null;
        dueDay?: number | null;
    }): Promise<PaymentMethod> {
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

    async updatePaymentMethod(data: {
        id: number;
        name: string;
        kind: "immediate" | "invoice" | "investment";
        closingDay: number | null;
        dueDay: number | null;
    }, workspaceId: number): Promise<PaymentMethod | undefined> {
        const { rows } = await pool.query(`
            UPDATE payment_methods
            SET name = $1, kind = $2, closing_day = $3, due_day = $4
            WHERE id = $5 AND workspace_id = $6 AND deleted_at IS NULL
            RETURNING id
            `, [data.name, data.kind, data.closingDay, data.dueDay, data.id, workspaceId]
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
