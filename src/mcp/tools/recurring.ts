import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { getMcpContext } from "../context";
import { resolveToolMember } from "../member";
import { dateField, memberIdFilterField, registerTool } from "../registerTool";
import { recurringService, recurringTransactionRepository } from "../services";

export function registerRecurringTools(server: McpServer): void {
    registerTool(
        server,
        "list_recurring",
        "Lista templates da aba Recorrentes (não as instâncias do mês). netAmount é o saldo dos templates (receitas menos despesas recorrentes). Instâncias do mês estão em list_expenses / list_incomes depois que o mês é aberto. memberId opcional filtra pela filiação.",
        {
            type: z.enum(["income", "expense"]).optional().describe("Filtrar por receita ou despesa; omitir lista os dois"),
            memberId: memberIdFilterField,
        },
        async ({ type, memberId }) => {
            const { workspaceId } = getMcpContext();
            return recurringService.getRecurringTransactions(workspaceId, type, memberId);
        }
    );

    registerTool(
        server,
        "create_recurring",
        "Cria um template recorrente. Não lança a instância deste mês; ela nasce ao listar/abrir o mês (list_expenses, list_incomes, get_month_summary, get_month_dues). A partir de é o mês, gravado no dia 1. Despesa herda paymentMethodId; receita herda walletId e não usa método. Para um lançamento único use create_expense / create_income.",
        {
            type: z.enum(["income", "expense"]).describe("income = receita, expense = despesa"),
            name: z.string().trim().min(1).max(80).describe("Nome do template. No máximo 80 caracteres"),
            amount: z.number().describe("Valor mensal"),
            startDate: dateField.describe("A partir de: dia 1 do mês (yyyy-MM-01)"),
            dueDate: dateField.optional().describe("Dia/data de vencimento de referência"),
            categoryId: z.number().int().positive().nullable().optional().describe("Categoria só faz sentido em despesa"),
            paymentMethodId: z.number().int().positive().nullable().optional().describe("Método da despesa recorrente. A instância herda; mudar o template depois não altera instância já lançada"),
            walletId: z.number().int().positive().nullable().optional().describe("Carteira da receita recorrente. Receita não usa método de pagamento"),
            memberId: z.number().int().positive().optional().describe("Filiação no espaço. Se omitido, usa o membro do token"),
        },
        async (args) => {
            const { workspaceId } = getMcpContext();
            const memberId = await resolveToolMember(args.memberId);
            return recurringService.createRecurringTransaction({ ...args, workspaceId, memberId });
        }
    );

    registerTool(
        server,
        "update_recurring",
        "Altera só o template recorrente. Lançamento já gerado não muda: valor, nome, vencimento, categoria, método, carteira e membro permanecem. Mês ainda sem instância nasce com o template novo ao ser aberto.",
        {
            id: z.number().int().positive().describe("ID do template"),
            name: z.string().trim().min(1).max(80).describe("Nome. No máximo 80 caracteres"),
            amount: z.number().describe("Valor mensal"),
            startDate: dateField.optional().describe("A partir de, dia 1 do mês (yyyy-MM-01)"),
            dueDate: dateField.nullable().optional().describe("Vencimento de referência"),
            categoryId: z.number().int().positive().nullable().optional().describe("Categoria (despesa)"),
            paymentMethodId: z.number().int().positive().nullable().optional().describe("Método da despesa. Omitir mantém o atual"),
            walletId: z.number().int().positive().nullable().optional().describe("Carteira da receita. Omitir mantém a atual"),
            memberId: z.number().int().positive().optional().describe("Filiação no espaço, só no template. Se omitido, mantém o membro atual. Instância já lançada não muda"),
        },
        async (args) => {
            const { workspaceId } = getMcpContext();
            const existing = await recurringTransactionRepository.getById(args.id, workspaceId);
            if (!existing) {
                throw new Error("Transação recorrente não encontrada");
            }
            const memberId = args.memberId === undefined
                ? existing.memberId
                : await resolveToolMember(args.memberId);
            return recurringService.updateRecurringTransaction({
                ...args,
                workspaceId,
                memberId,
                paymentMethodId: args.paymentMethodId !== undefined ? args.paymentMethodId : existing.paymentMethodId,
                walletId: args.walletId !== undefined ? args.walletId : existing.walletId,
            }, workspaceId);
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
