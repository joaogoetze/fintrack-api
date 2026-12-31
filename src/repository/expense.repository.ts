import { Expense, UpdateExpenseRequest, ExpenseItem, CreateExpenseRequest } from "../types/Expense";
import { pool } from "../database";
import { toCamel, toCamelMany } from "../utils/case";

export class ExpenseRepository {

    async getExpenses(month: string, workspaceId: number): Promise<ExpenseItem[]> {   
        const { rows } = await pool.query(`
            SELECT e.*, w.name as wallet_name, (w.deleted_at IS NOT NULL) as wallet_deleted,
                c.name as category_name, (c.deleted_at IS NOT NULL) as category_deleted,
                pm.name as payment_method_name, pm.kind as payment_method_kind,
                pm.wallet_id as payment_method_wallet_id, pmw.name as payment_method_wallet_name,
                dw.name as destination_wallet_name, (dw.deleted_at IS NOT NULL) as destination_wallet_deleted
            FROM expenses e
            LEFT JOIN wallets w ON e.wallet_id = w.id
            LEFT JOIN categories c ON e.category_id = c.id
            LEFT JOIN payment_methods pm ON e.payment_method_id = pm.id
            LEFT JOIN wallets pmw ON pm.wallet_id = pmw.id
            LEFT JOIN wallets dw ON e.destination_wallet_id = dw.id
            WHERE e.workspace_id = $1
            AND e.deleted_at IS NULL
            AND COALESCE(e.due_date, e.date, e.month_start, e.created_at::date, now()::date) >= $2::date
            AND COALESCE(e.due_date, e.date, e.month_start, e.created_at::date, now()::date) < ($2::date + INTERVAL '1 month')
            ORDER BY e.paid ASC,
                CASE WHEN e.paid THEN NULL ELSE e.due_date END ASC NULLS LAST,
                CASE WHEN e.paid THEN e.date ELSE NULL END DESC NULLS LAST
            `, [workspaceId, month + '-01']
        );
        return toCamelMany(rows);
    }

    async getExpenseById(id: number, workspaceId?: number): Promise<Expense | undefined> {
        let query = `SELECT * FROM expenses WHERE id = $1`;
        const params: any[] = [id];

        if (workspaceId !== undefined) {
            query += ` AND workspace_id = $2`;
            params.push(workspaceId);
        }

        const { rows } = await pool.query(query, params);
        return toCamel(rows[0]);
    }

    async createExpense(data: CreateExpenseRequest): Promise<Expense> {
        const { rows } = await pool.query(`
            INSERT INTO expenses
            (name, amount, date, due_date, wallet_id, category_id, recurring_transaction_id, paid, workspace_id, member_id, payment_method_id, purchased_at, installment_group_id, installment_index, installment_count, destination_wallet_id, month_start)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)
            RETURNING *
            `, [
                data.name, 
                data.amount, 
                data.date || null, 
                data.dueDate || null, 
                data.walletId || null, 
                data.categoryId || null,
                data.recurringTransactionId || null, 
                data.paid ?? true,
                data.workspaceId,
                data.memberId ?? null,
                data.paymentMethodId ?? null,
                data.purchasedAt ?? null,
                data.installmentGroupId ?? null,
                data.installmentIndex ?? null,
                data.installmentCount ?? null,
                data.destinationWalletId ?? null,
                data.monthStart ?? null,
            ]
        );
        return toCamel(rows[0]);
    }

    async listUnpaidInvoiceCycle(paymentMethodId: number, dueDate: string, workspaceId: number): Promise<Expense[]> {
        const { rows } = await pool.query(`
            SELECT * FROM expenses
            WHERE payment_method_id = $1
            AND due_date = $2::date
            AND workspace_id = $3
            AND paid = false
            AND deleted_at IS NULL
            ORDER BY id ASC
            `, [paymentMethodId, dueDate, workspaceId]
        );
        return toCamelMany(rows);
    }

    async listFromInstallment(groupId: number, fromIndex: number, workspaceId: number): Promise<Expense[]> {
        const { rows } = await pool.query(`
            SELECT * FROM expenses
            WHERE installment_group_id = $1 AND workspace_id = $2
            AND installment_index >= $3 AND deleted_at IS NULL
            ORDER BY installment_index ASC
            `, [groupId, workspaceId, fromIndex]
        );
        return toCamelMany(rows);
    }

    async setInstallmentGroup(id: number, groupId: number, index: number, count: number): Promise<void> {
        await pool.query(`
            UPDATE expenses
            SET installment_group_id = $1, installment_index = $2, installment_count = $3
            WHERE id = $4
            `, [groupId, index, count, id]
        );
    }

    async patchInstallmentShared(data: {
        id: number;
        name: string;
        amount: number;
        categoryId: number | null;
        memberId: number | null;
        paymentMethodId: number | null;
        dueDate: string | null;
    }): Promise<void> {
        await pool.query(`
            UPDATE expenses
            SET name = $1, amount = $2, category_id = $3, member_id = $4, payment_method_id = $5, due_date = $6
            WHERE id = $7
            `, [data.name, data.amount, data.categoryId, data.memberId, data.paymentMethodId, data.dueDate, data.id]
        );
    }

    async updateExpense(data: UpdateExpenseRequest): Promise<Expense> {
        const { rows } = await pool.query(`
            UPDATE expenses
            SET name = $1, amount = $2, date = $3, due_date = $4, wallet_id = $5, category_id = $6, paid = $7, member_id = $8, payment_method_id = $9, destination_wallet_id = $10, purchased_at = $11, month_start = $12
            WHERE id = $13
            RETURNING *
            `, [data.name, data.amount, data.date || null, data.dueDate || null, data.walletId || null, data.categoryId || null, data.paid ?? false, data.memberId ?? null, data.paymentMethodId ?? null, data.destinationWalletId ?? null, data.purchasedAt ?? null, data.monthStart ?? null, data.id]
        );
        return toCamel(rows[0]);
    }

    async hasRecurringInMonth(recurringTransactionId: number, month: string, workspaceId: number): Promise<boolean> {
        const { rows } = await pool.query(`
            SELECT 1 FROM expenses
            WHERE workspace_id = $1
            AND recurring_transaction_id = $2
            AND due_date >= $3::date
            AND due_date < ($3::date + INTERVAL '1 month')
            LIMIT 1
            `, [workspaceId, recurringTransactionId, `${month}-01`]
        );
        return rows.length > 0;
    }

    async listDeletedInstallments(groupId: number, fromIndex: number, workspaceId: number, deletedAt: Date): Promise<Expense[]> {
        const { rows } = await pool.query(`
            SELECT * FROM expenses
            WHERE installment_group_id = $1 AND workspace_id = $2
            AND installment_index >= $3 AND deleted_at = $4
            ORDER BY installment_index ASC
            `, [groupId, workspaceId, fromIndex, deletedAt]
        );
        return toCamelMany(rows);
    }

    async deleteExpense(id: number, deletedAt: Date = new Date()): Promise<Expense | undefined> {
        const { rows } = await pool.query(`
            UPDATE expenses
            SET deleted_at = $2
            WHERE id = $1 AND deleted_at IS NULL
            RETURNING *
            `, [id, deletedAt]
        );
        return rows[0] ? toCamel(rows[0]) : undefined;
    }

    async restoreExpense(id: number): Promise<Expense | undefined> {
        const { rows } = await pool.query(`
            UPDATE expenses
            SET deleted_at = NULL
            WHERE id = $1 AND deleted_at IS NOT NULL
            RETURNING *
            `, [id]
        );
        return rows[0] ? toCamel(rows[0]) : undefined;
    }

    async updatePaidStatus(
        id: number,
        paid: boolean,
        walletId: number | null,
        date: string | null,
        paymentMethodId: number | null,
        destinationWalletId: number | null = null,
        categoryId: number | null = null,
        setCategory = false,
        monthStart: string | null = null,
        setMonthStart = false,
    ): Promise<Expense> {
        const { rows } = await pool.query(`
            UPDATE expenses
            SET paid = $1, wallet_id = $2, date = $3, payment_method_id = $4, destination_wallet_id = $5,
                category_id = CASE WHEN $8 THEN $7 ELSE category_id END,
                month_start = CASE WHEN $9 THEN $10 ELSE month_start END
            WHERE id = $6
            RETURNING *
            `, [paid, walletId, date, paymentMethodId, destinationWalletId, id, categoryId, setCategory, setMonthStart, monthStart]
        );
        return toCamel(rows[0]);
    }
}