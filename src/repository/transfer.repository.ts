import { CreateTransferRequest, Transfer } from "../types/Transfer";
import { pool } from "../database";
import { AppError } from "../utils/errors";
import { toCamel } from "../utils/case";
import { formatDateOnly } from "../utils/dates";

export class TransferRepository {
    async createTransfer(data: CreateTransferRequest): Promise<Transfer> {
        const client = await pool.connect();
        try {
            await client.query('BEGIN');

            const checkWallets = await client.query(
                `SELECT id, name, balance, workspace_id FROM wallets 
                 WHERE id IN ($1, $2) AND workspace_id = $3 AND deleted_at IS NULL`,
                [data.sourceWalletId, data.destinationWalletId, data.workspaceId]
            );

            if (checkWallets.rows.length !== 2) {
                throw new AppError(404, 'Uma ou ambas as carteiras não foram encontradas neste espaço');
            }

            const sourceWallet = checkWallets.rows.find((r: any) => r.id === data.sourceWalletId);
            if (sourceWallet && Number(sourceWallet.balance) < data.amount) {
                throw new AppError(400, 'Saldo insuficiente na carteira de origem');
            }

            await client.query(
                `UPDATE wallets 
                 SET balance = balance - $1 
                 WHERE id = $2 AND workspace_id = $3`,
                [data.amount, data.sourceWalletId, data.workspaceId]
            );

            await client.query(
                `UPDATE wallets 
                 SET balance = balance + $1 
                 WHERE id = $2 AND workspace_id = $3`,
                [data.amount, data.destinationWalletId, data.workspaceId]
            );

            const { rows } = await client.query(
                `INSERT INTO transfers 
                 (source_wallet_id, destination_wallet_id, amount, date, workspace_id, expense_id)
                 VALUES ($1, $2, $3, $4, $5, $6)
                 RETURNING *`,
                [
                    data.sourceWalletId,
                    data.destinationWalletId,
                    data.amount,
                    data.date,
                    data.workspaceId,
                    data.expenseId ?? null,
                ]
            );

            await client.query('COMMIT');

            const transfer = toCamel<Transfer>(rows[0]);
            return {
                ...transfer,
                date: formatDateOnly(transfer.date) as string,
            };
        } catch (error) {
            await client.query('ROLLBACK');
            throw error;
        } finally {
            client.release();
        }
    }

    async reverseByExpense(expenseId: number, workspaceId: number): Promise<boolean> {
        const client = await pool.connect();
        try {
            await client.query("BEGIN");
            const { rows } = await client.query(
                `SELECT * FROM transfers WHERE expense_id = $1 AND workspace_id = $2`,
                [expenseId, workspaceId],
            );
            if (rows.length === 0) {
                await client.query("COMMIT");
                return false;
            }
            for (const row of rows) {
                await client.query(
                    `UPDATE wallets SET balance = balance + $1 WHERE id = $2 AND workspace_id = $3`,
                    [row.amount, row.source_wallet_id, workspaceId],
                );
                await client.query(
                    `UPDATE wallets SET balance = balance - $1 WHERE id = $2 AND workspace_id = $3`,
                    [row.amount, row.destination_wallet_id, workspaceId],
                );
            }
            await client.query(
                `DELETE FROM transfers WHERE expense_id = $1 AND workspace_id = $2`,
                [expenseId, workspaceId],
            );
            await client.query("COMMIT");
            return true;
        } catch (error) {
            await client.query("ROLLBACK");
            throw error;
        } finally {
            client.release();
        }
    }

    async reverseTransfer(id: number, workspaceId: number): Promise<void> {
        const client = await pool.connect();
        try {
            await client.query("BEGIN");
            const { rows } = await client.query(
                `SELECT * FROM transfers WHERE id = $1 AND workspace_id = $2`,
                [id, workspaceId],
            );
            const transfer = rows[0];
            if (!transfer) {
                throw new AppError(404, "Transferência não encontrada");
            }
            if (transfer.expense_id != null) {
                throw new AppError(400, "Transferência de investimento não pode ser desfeita por aqui");
            }
            await client.query(
                `UPDATE wallets SET balance = balance + $1 WHERE id = $2 AND workspace_id = $3`,
                [transfer.amount, transfer.source_wallet_id, workspaceId],
            );
            await client.query(
                `UPDATE wallets SET balance = balance - $1 WHERE id = $2 AND workspace_id = $3`,
                [transfer.amount, transfer.destination_wallet_id, workspaceId],
            );
            await client.query(
                `DELETE FROM transfers WHERE id = $1 AND workspace_id = $2`,
                [id, workspaceId],
            );
            await client.query("COMMIT");
        } catch (error) {
            await client.query("ROLLBACK");
            throw error;
        } finally {
            client.release();
        }
    }
}

