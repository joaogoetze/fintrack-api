import {
    RecurringTransaction,
    RecurringTransactionItem,
    CreateRecurringTransactionInput,
    UpdateRecurringTransactionInput
} from "../types/RecurringTransaction";
import { formatDateOnly } from "../utils/dates";
import { pool } from "../database";
import { toCamelMany } from "../utils/case";

function mapItem(row: Record<string, any>): RecurringTransactionItem {
    return {
        id: row.id,
        type: row.type,
        name: row.name,
        amount: Number(row.amount),
        startDate: formatDateOnly(row.start_date ?? row.startDate),
        dueDate: formatDateOnly(row.due_date ?? row.dueDate),
        workspaceId: row.workspace_id ?? row.workspaceId,
        categoryId: row.category_id ?? row.categoryId ?? null,
        categoryName: row.category_name ?? row.categoryName ?? null,
        categoryDeleted: Boolean(row.category_deleted ?? row.categoryDeleted),
        paymentMethodId: row.payment_method_id ?? row.paymentMethodId ?? null,
        paymentMethodName: row.payment_method_name ?? row.paymentMethodName ?? null,
        paymentMethodKind: row.payment_method_kind ?? row.paymentMethodKind ?? null,
        paymentMethodWalletName: row.payment_method_wallet_name ?? row.paymentMethodWalletName ?? null,
        walletId: row.wallet_id ?? row.walletId ?? null,
        walletName: row.wallet_name ?? row.walletName ?? null,
        walletDeleted: Boolean(row.wallet_deleted ?? row.walletDeleted),
        memberId: row.member_id ?? row.memberId ?? null,
    };
}

export class RecurringTransactionRepository {

    async createRecurringTransacion(data: CreateRecurringTransactionInput): Promise<RecurringTransactionItem> {
        const { rows } = await pool.query(`
            INSERT INTO recurring_transactions
            (type, name, amount, start_date, due_date, workspace_id, category_id, member_id, payment_method_id, wallet_id)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
            RETURNING *
            `, [data.type, data.name, data.amount, data.startDate, data.dueDate ?? null, data.workspaceId, data.categoryId ?? null, data.memberId ?? null, data.paymentMethodId ?? null, data.walletId ?? null]
        );
        return mapItem(rows[0]);
    }

    async getById(id: number, workspaceId: number): Promise<RecurringTransaction | undefined> {
        const { rows } = await pool.query(`
            SELECT * FROM recurring_transactions
            WHERE id = $1 AND workspace_id = $2 AND deleted_at IS NULL
            `, [id, workspaceId]
        );
        return toCamelMany(rows)[0];
    }

    async getRecurringTransactionByDate(date: string, type: string, workspaceId: number): Promise<RecurringTransaction[]> {
        const { rows } = await pool.query(`
            SELECT * FROM recurring_transactions
            WHERE start_date <= $1 AND type = $2 AND workspace_id = $3
            AND deleted_at IS NULL
            ORDER BY id ASC
            `, [date + '-01', type, workspaceId]
        );
        return toCamelMany(rows);
    }

    async getRecurringTransactions(workspaceId: number, type?: string, memberId?: number): Promise<RecurringTransactionItem[]> {
        let query = `
            SELECT rt.*, c.name as category_name, (c.deleted_at IS NOT NULL) as category_deleted,
                pm.name as payment_method_name, pm.kind as payment_method_kind,
                pmw.name as payment_method_wallet_name, w.name as wallet_name, (w.deleted_at IS NOT NULL) as wallet_deleted
            FROM recurring_transactions rt
            LEFT JOIN categories c ON rt.category_id = c.id
            LEFT JOIN payment_methods pm ON rt.payment_method_id = pm.id
            LEFT JOIN wallets pmw ON pm.wallet_id = pmw.id
            LEFT JOIN wallets w ON rt.wallet_id = w.id
            WHERE rt.workspace_id = $1
            AND rt.deleted_at IS NULL
        `;
        const params: any[] = [workspaceId];

        if (type) {
            query += ` AND rt.type = $${params.length + 1}`;
            params.push(type);
        }

        if (memberId != null) {
            query += ` AND rt.member_id = $${params.length + 1}`;
            params.push(memberId);
        }

        query += ` ORDER BY rt.type ASC, rt.due_date ASC, rt.id DESC`;

        const { rows } = await pool.query(query, params);
        return rows.map(mapItem);
    }

    async updateRecurringTransaction(data: UpdateRecurringTransactionInput, workspaceId: number): Promise<RecurringTransactionItem | undefined> {
        const { rows } = await pool.query(`
            UPDATE recurring_transactions 
            SET name = $1, amount = $2, due_date = $3, category_id = $4, start_date = COALESCE($5, start_date), member_id = $6, payment_method_id = $7, wallet_id = $8
            WHERE id = $9 AND workspace_id = $10 AND deleted_at IS NULL
            RETURNING *
            `, [
                data.name,
                data.amount,
                data.dueDate ?? null,
                data.categoryId ?? null,
                data.startDate ?? null,
                data.memberId ?? null,
                data.paymentMethodId ?? null,
                data.walletId ?? null,
                data.id,
                workspaceId,
            ]
        );
        return rows[0] ? mapItem(rows[0]) : undefined;
    }

    async deleteRecurringTransaction(id: number, workspaceId: number): Promise<RecurringTransactionItem | undefined> {
        const { rows } = await pool.query(`
            UPDATE recurring_transactions
            SET deleted_at = now()
            WHERE id = $1 AND workspace_id = $2 AND deleted_at IS NULL
            RETURNING *
            `, [id, workspaceId]
        );
        return rows[0] ? mapItem(rows[0]) : undefined;
    }

    async restoreRecurringTransaction(id: number, workspaceId: number): Promise<RecurringTransactionItem | undefined> {
        const { rows } = await pool.query(`
            UPDATE recurring_transactions
            SET deleted_at = NULL
            WHERE id = $1 AND workspace_id = $2 AND deleted_at IS NOT NULL
            RETURNING *
            `, [id, workspaceId]
        );
        return rows[0] ? mapItem(rows[0]) : undefined;
    }
}
