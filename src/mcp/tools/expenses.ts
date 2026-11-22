import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { getMcpContext } from "../context";
import { dateField, monthField, registerTool } from "../registerTool";
import { expenseService } from "../services";

export function registerExpenseTools(server: McpServer): void {
    registerTool(
        server,
        "list_expenses",
        "Lista despesas lançadas no mês (pagas e a pagar), inclusive instâncias de recorrentes já materializadas. Use para ver gastos do mês. Templates de todo mês ficam em list_recurring. Resumo agregado: get_month_summary. month = yyyy-MM. Listar o mês materializa recorrentes em atraso.",
        { month: monthField },
        async ({ month }) => {
            const { workspaceId } = getMcpContext();
            return expenseService.getExpenses(month, workspaceId);
        }
    );

    registerTool(
        server,
        "create_expense",
        "Lança uma despesa neste mês no espaço do token. Não use para planejar teto — isso é estimativa na categoria (create_category / update_category). Não use para todo mês igual — isso é create_recurring. Se paid=true, walletId é obrigatório e o saldo da carteira cai.",
        {
            name: z.string().min(1).describe("Nome da despesa"),
            amount: z.number().describe("Valor do lançamento"),
            dueDate: dateField.optional().describe("Data de vencimento yyyy-MM-dd"),
            date: dateField.nullable().optional().describe("Data de pagamento yyyy-MM-dd; se preenchida, marca como paga"),
            paid: z.boolean().optional().describe("Pago? Se true, exige walletId"),
            walletId: z.number().int().positive().nullable().optional().describe("Carteira; obrigatória se paga"),
            categoryId: z.number().int().positive().nullable().optional().describe("Categoria da despesa, não é estimativa"),
        },
        async (args) => {
            const { workspaceId } = getMcpContext();
            return expenseService.createExpense({ ...args, workspaceId });
        }
    );

    registerTool(
        server,
        "update_expense",
        "Altera uma despesa já lançada. Para só pagar/desfazer pagamento use set_expense_paid. Pago continua exigindo carteira.",
        {
            id: z.number().int().positive().describe("ID da despesa"),
            name: z.string().min(1).optional().describe("Nome"),
            amount: z.number().optional().describe("Valor do lançamento"),
            dueDate: dateField.nullable().optional().describe("Vencimento yyyy-MM-dd"),
            date: dateField.nullable().optional().describe("Data de pagamento yyyy-MM-dd"),
            paid: z.boolean().optional().describe("Pago?"),
            walletId: z.number().int().positive().nullable().optional().describe("Carteira"),
            categoryId: z.number().int().positive().nullable().optional().describe("Categoria"),
        },
        async (args) => {
            const { workspaceId } = getMcpContext();
            return expenseService.updateExpense({ ...args, workspaceId }, workspaceId);
        }
    );

    registerTool(
        server,
        "set_expense_paid",
        "Marca ou desmarca uma despesa como paga. Ao pagar, walletId é obrigatório e o saldo da carteira é debitado. Ao desfazer, o valor é estornado. Não cria despesa nova — use create_expense.",
        {
            id: z.number().int().positive().describe("ID da despesa"),
            paid: z.boolean().describe("true = pagar, false = desfazer pagamento"),
            walletId: z.number().int().positive().optional().describe("Carteira obrigatória ao pagar"),
            date: dateField.nullable().optional().describe("Data do pagamento yyyy-MM-dd"),
            amount: z.number().optional().describe("Valor a movimentar na carteira; padrão é o da despesa"),
        },
        async (args) => {
            const { workspaceId } = getMcpContext();
            return expenseService.updatePaidStatus({
                id: args.id,
                paid: args.paid,
                walletId: args.walletId ?? null,
                date: args.date,
                amount: args.amount as number,
            }, workspaceId);
        }
    );

    registerTool(
        server,
        "delete_expense",
        "Remove uma despesa (soft-delete). Se estava paga, estorna a carteira. Não apaga o template recorrente — use delete_recurring.",
        {
            id: z.number().int().positive().describe("ID da despesa"),
        },
        async ({ id }) => {
            const { workspaceId } = getMcpContext();
            return expenseService.deleteExpense(id, workspaceId);
        }
    );
}
