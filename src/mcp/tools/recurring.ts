import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { getMcpContext } from "../context";
import { dateField, registerTool } from "../registerTool";
import { recurringService } from "../services";

export function registerRecurringTools(server: McpServer): void {
    registerTool(
        server,
        "list_recurring",
        "Lista templates da aba Recorrentes (não as instâncias do mês). netAmount é o saldo dos templates (receitas menos despesas recorrentes). Instâncias do mês estão em list_expenses / list_incomes depois que o mês é aberto.",
        {
            type: z.enum(["income", "expense"]).optional().describe("Filtrar por receita ou despesa; omitir lista os dois"),
        },
        async ({ type }) => {
            const { workspaceId } = getMcpContext();
            return recurringService.getRecurringTransactions(workspaceId, type);
        }
    );

    registerTool(
        server,
        "create_recurring",
        "Cria um template recorrente. Não lança a instância deste mês; ela nasce ao listar/abrir o mês (list_expenses, list_incomes, get_month_summary, get_month_dues). Para um lançamento único use create_expense / create_income.",
        {
            type: z.enum(["income", "expense"]).describe("income = receita, expense = despesa"),
            name: z.string().min(1).describe("Nome do template"),
            amount: z.number().describe("Valor mensal"),
            startDate: dateField.describe("A partir de quando o template vale (yyyy-MM-dd)"),
            dueDate: dateField.optional().describe("Dia/data de vencimento de referência"),
            categoryId: z.number().int().positive().nullable().optional().describe("Categoria só faz sentido em despesa"),
        },
        async (args) => {
            const { workspaceId } = getMcpContext();
            return recurringService.createRecurringTransaction({ ...args, workspaceId });
        }
    );

    registerTool(
        server,
        "update_recurring",
        "Altera um template recorrente. Não edita instâncias já materializadas no mês — essas são despesas/receitas (update_expense / update_income).",
        {
            id: z.number().int().positive().describe("ID do template"),
            name: z.string().min(1).describe("Nome"),
            amount: z.number().describe("Valor mensal"),
            startDate: dateField.optional().describe("Início yyyy-MM-dd"),
            dueDate: dateField.nullable().optional().describe("Vencimento de referência"),
            categoryId: z.number().int().positive().nullable().optional().describe("Categoria (despesa)"),
        },
        async (args) => {
            const { workspaceId } = getMcpContext();
            return recurringService.updateRecurringTransaction({ ...args, workspaceId }, workspaceId);
        }
    );

    registerTool(
        server,
        "delete_recurring",
        "Soft-delete do template. Meses futuros deixam de materializar. Instâncias já criadas no mês continuam até delete_expense / delete_income.",
        {
            id: z.number().int().positive().describe("ID do template"),
        },
        async ({ id }) => {
            const { workspaceId } = getMcpContext();
            return recurringService.deleteRecurringTransaction(id, workspaceId);
        }
    );
}
