import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { getMcpContext } from "../context";
import { resolveToolMember } from "../member";
import { dateField, memberIdFilterField, monthField, registerTool } from "../registerTool";
import { incomeRepository, incomeService } from "../services";

export function registerIncomeTools(server: McpServer): void {
    registerTool(
        server,
        "list_incomes",
        "Lista receitas lançadas no mês (recebidas e a receber), inclusive instâncias de recorrentes. Receita não tem categoria. Templates: list_recurring. Resumo: get_month_summary. month = yyyy-MM. Listar materializa recorrentes. memberId opcional filtra pela filiação; sem membro some com o filtro.",
        { month: monthField, memberId: memberIdFilterField },
        async ({ month, memberId }) => {
            const { workspaceId } = getMcpContext();
            return incomeService.getIncomes(month, workspaceId, memberId);
        }
    );

    registerTool(
        server,
        "create_income",
        "Lança uma receita. Sem vencimento e sem data de recebimento, mande month (yyyy-MM) para o lançamento entrar nesse mês; sem month, vale o mês da criação. Não use para todo mês igual — isso é create_recurring com type income. Se paid=true (recebida), walletId é obrigatório e o saldo da carteira sobe. projected=true soma em receitas previstas do mês mesmo sem dueDate; dueDate marca projected se omitido. Receita não tem categoryId.",
        {
            name: z.string().trim().min(1).max(80).describe("Nome da receita. No máximo 80 caracteres"),
            amount: z.number().describe("Valor do lançamento"),
            dueDate: dateField.optional().describe("Data de vencimento yyyy-MM-dd"),
            date: dateField.nullable().optional().describe("Data de recebimento yyyy-MM-dd"),
            paid: z.boolean().optional().describe("Recebida? Se true, exige walletId"),
            walletId: z.number().int().positive().nullable().optional().describe("Carteira; obrigatória se recebida"),
            memberId: z.number().int().positive().optional().describe("Filiação no espaço. Se omitido, usa o membro do token"),
            projected: z.boolean().optional().describe("Prevista? Soma no previsto do mês. Padrão: true se houver dueDate"),
            month: monthField.optional().describe("Mês yyyy-MM. Sem vencimento e sem data de recebimento, o lançamento entra neste mês. Sem month, vale o mês da criação"),
        },
        async (args) => {
            const { workspaceId } = getMcpContext();
            const memberId = await resolveToolMember(args.memberId);
            return incomeService.createIncome({ ...args, workspaceId, memberId });
        }
    );

    registerTool(
        server,
        "update_income",
        "Altera uma receita já lançada. Para só receber/desfazer use set_income_paid.",
        {
            id: z.number().int().positive().describe("ID da receita"),
            name: z.string().trim().min(1).max(80).optional().describe("Nome. No máximo 80 caracteres"),
            amount: z.number().optional().describe("Valor do lançamento"),
            dueDate: dateField.nullable().optional().describe("Vencimento yyyy-MM-dd"),
            date: dateField.nullable().optional().describe("Data de recebimento yyyy-MM-dd"),
            paid: z.boolean().optional().describe("Recebida?"),
            walletId: z.number().int().positive().nullable().optional().describe("Carteira"),
            memberId: z.number().int().positive().optional().describe("Filiação no espaço. Se omitido, mantém o membro atual"),
            projected: z.boolean().optional().describe("Prevista? Soma no previsto do mês"),
            month: monthField.optional().describe("Mês yyyy-MM. Sem vencimento e sem data de recebimento, o lançamento fica neste mês"),
        },
        async (args) => {
            const { workspaceId } = getMcpContext();
            const existing = await incomeRepository.getIncomeById(args.id, workspaceId);
            if (!existing) {
                throw new Error("Receita não encontrada");
            }
            const memberId = args.memberId === undefined
                ? existing.memberId
                : await resolveToolMember(args.memberId);
            return incomeService.updateIncome({ ...args, workspaceId, memberId }, workspaceId);
        }
    );

    registerTool(
        server,
        "set_income_paid",
        "Marca ou desmarca uma receita como recebida. Ao receber, walletId é obrigatório e o saldo da carteira é creditado. Ao desfazer, estorna e zera a data; a carteira pode permanecer no lançamento.",
        {
            id: z.number().int().positive().describe("ID da receita"),
            paid: z.boolean().describe("true = receber, false = desfazer recebimento"),
            walletId: z.number().int().positive().optional().describe("Carteira obrigatória ao receber"),
            date: dateField.nullable().optional().describe("Data do recebimento yyyy-MM-dd"),
            amount: z.number().optional().describe("Valor a movimentar; padrão é o da receita"),
        },
        async (args) => {
            const { workspaceId } = getMcpContext();
            const existing = await incomeRepository.getIncomeById(args.id, workspaceId);
            if (!existing) {
                throw new Error("Receita não encontrada");
            }
            return incomeService.updatePaidStatus({
                id: args.id,
                paid: args.paid,
                walletId: args.walletId ?? null,
                date: args.date,
                amount: args.amount ?? existing.amount,
            }, workspaceId);
        }
    );

    registerTool(
        server,
        "delete_income",
        "Remove uma receita (soft-delete). Se estava recebida, estorna a carteira. Não apaga o template — use delete_recurring.",
        {
            id: z.number().int().positive().describe("ID da receita"),
        },
        async ({ id }) => {
            const { workspaceId } = getMcpContext();
            return incomeService.deleteIncome(id, workspaceId);
        }
    );
}
