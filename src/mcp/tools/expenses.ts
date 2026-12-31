import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { getMcpContext } from "../context";
import { resolveToolMember } from "../member";
import { dateField, memberIdFilterField, monthField, registerTool } from "../registerTool";
import { expenseRepository, expenseService } from "../services";

export function registerExpenseTools(server: McpServer): void {
    registerTool(
        server,
        "list_expenses",
        "Lista despesas lançadas no mês (pagas e a pagar), inclusive instâncias de recorrentes já materializadas. Use para ver gastos do mês. Templates de todo mês ficam em list_recurring. Resumo agregado: get_month_summary. month = yyyy-MM. Listar o mês materializa recorrentes em atraso. memberId opcional filtra pela filiação; sem membro some com o filtro.",
        { month: monthField, memberId: memberIdFilterField },
        async ({ month, memberId }) => {
            const { workspaceId } = getMcpContext();
            return expenseService.getExpenses(month, workspaceId, memberId);
        }
    );

    registerTool(
        server,
        "create_expense",
        "Lança uma despesa no espaço do token. Sem vencimento e sem data de pagamento, mande month (yyyy-MM) para o lançamento entrar nesse mês; sem month, vale o mês da criação. Não use para planejar teto — isso é estimativa (set_month_estimate ou o padrão da categoria). Não use para todo mês igual — isso é create_recurring. Imediato pago exige paymentMethodId e debita a carteira do método. Fatura (crédito): mande o método de fatura, purchasedAt e installmentCount, sem paid; nasce a pagar, com vencimento no ciclo. Parcelas são várias despesas do mesmo grupo; amount é o valor da parcela, não o total. Investimento: o método não tem carteira; walletId (de onde sai) e destinationWalletId (para onde vai) são obrigatórios ao pagar; a pagar podem ficar vazios. Conta no mês; se paga, gera transferência e a origem não é debitada de novo como despesa.",
        {
            name: z.string().trim().min(1).max(80).describe("Nome da despesa. No máximo 80 caracteres"),
            amount: z.number().describe("Valor do lançamento. Na fatura parcelada, valor da parcela, não o total"),
            dueDate: dateField.optional().describe("Data de vencimento yyyy-MM-dd. Na fatura o vencimento sai do ciclo"),
            date: dateField.nullable().optional().describe("Data de pagamento yyyy-MM-dd; se preenchida, marca como paga (imediato)"),
            paid: z.boolean().optional().describe("Pago? Só no método imediato. Se true, exige paymentMethodId. Não use em fatura nem investimento"),
            paymentMethodId: z.number().int().positive().nullable().optional().describe("Método de pagamento. Obrigatório se paga. No imediato a carteira é a do método"),
            walletId: z.number().int().positive().nullable().optional().describe("De onde sai. Só investimento; obrigatório ao pagar"),
            destinationWalletId: z.number().int().positive().nullable().optional().describe("Para onde vai. Só investimento; obrigatório ao pagar"),
            categoryId: z.number().int().positive().nullable().optional().describe("Categoria da despesa, não é estimativa"),
            purchasedAt: dateField.optional().describe("Data da compra yyyy-MM-dd. Obrigatória em despesa no crédito"),
            installmentCount: z.number().int().min(1).max(48).optional().describe("Número de parcelas no crédito. 1 é à vista na fatura"),
            memberId: z.number().int().positive().optional().describe("Filiação no espaço. Se omitido, usa o membro do token"),
            month: monthField.optional().describe("Mês yyyy-MM. Sem vencimento e sem data de pagamento, o lançamento entra neste mês. Sem month, vale o mês da criação"),
        },
        async (args) => {
            const { workspaceId } = getMcpContext();
            const memberId = await resolveToolMember(args.memberId);
            return expenseService.createExpense({ ...args, workspaceId, memberId });
        }
    );

    registerTool(
        server,
        "update_expense",
        "Altera uma despesa já lançada. Para só pagar/desfazer pagamento use set_expense_paid. Pago no imediato continua exigindo método de pagamento; a carteira sai do método. Em fatura, o vencimento sai do ciclo do método (fecha/vence); trocar o cartão recalcula o vencimento para a parcela entrar na fatura certa. Ao passar de imediato para fatura, mande purchasedAt (data da compra); a despesa fica a pagar e o saldo da carteira volta. Investimento a pagar pode mudar categoria, valor e nome sem origem e destino; ao pagar, walletId e destinationWalletId são obrigatórios. Em parcela, scope later replica categoria, membro, método, valor, nome e o vencimento do ciclo nesta e nas próximas; all em todas do grupo. Não replica data de pagamento nem pago.",
        {
            id: z.number().int().positive().describe("ID da despesa"),
            name: z.string().trim().min(1).max(80).optional().describe("Nome. No máximo 80 caracteres"),
            amount: z.number().optional().describe("Valor do lançamento"),
            dueDate: dateField.nullable().optional().describe("Vencimento yyyy-MM-dd"),
            date: dateField.nullable().optional().describe("Data de pagamento yyyy-MM-dd"),
            paid: z.boolean().optional().describe("Pago?"),
            paymentMethodId: z.number().int().positive().nullable().optional().describe("Método de pagamento"),
            walletId: z.number().int().positive().nullable().optional().describe("De onde sai. Só investimento; obrigatório ao pagar"),
            destinationWalletId: z.number().int().positive().nullable().optional().describe("Para onde vai. Só investimento; obrigatório ao pagar"),
            categoryId: z.number().int().positive().nullable().optional().describe("Categoria"),
            purchasedAt: dateField.nullable().optional().describe("Data da compra yyyy-MM-dd. Obrigatória ao passar a despesa para fatura"),
            memberId: z.number().int().positive().optional().describe("Filiação no espaço. Se omitido, mantém o membro atual"),
            month: monthField.optional().describe("Mês yyyy-MM. Sem vencimento e sem data de pagamento, o lançamento fica neste mês"),
            scope: z.enum(["later", "all"]).optional().describe("later = esta parcela e as próximas; all = todas do grupo"),
        },
        async (args) => {
            const { workspaceId } = getMcpContext();
            const existing = await expenseRepository.getExpenseById(args.id, workspaceId);
            if (!existing) {
                throw new Error("Despesa não encontrada");
            }
            const { scope, ...rest } = args;
            const memberId = args.memberId === undefined
                ? existing.memberId
                : await resolveToolMember(args.memberId);
            return expenseService.updateExpense({ ...rest, workspaceId, memberId }, workspaceId, scope);
        }
    );

    registerTool(
        server,
        "set_expense_paid",
        "Marca ou desmarca uma despesa como paga. Ao pagar, paymentMethodId é obrigatório (ou já está no lançamento) e a carteira debitada é a do método. settleInvoice paga toda a fatura: todas as não pagas do mesmo método e mesmo vencimento. Investimento exige sourceWalletId e destinationWalletId; o sistema gera a transferência e a origem não é debitada de novo como despesa. Ao desfazer, estorna a transferência ou a carteira, zera walletId e a data; o método pode permanecer.",
        {
            id: z.number().int().positive().describe("ID da despesa"),
            paid: z.boolean().describe("true = pagar, false = desfazer pagamento"),
            paymentMethodId: z.number().int().positive().optional().describe("Método de pagamento ao pagar"),
            date: dateField.nullable().optional().describe("Data do pagamento yyyy-MM-dd"),
            amount: z.number().optional().describe("Valor a movimentar na carteira; padrão é o da despesa"),
            settleInvoice: z.boolean().optional().describe("true paga todas as não pagas do mesmo método e mesmo vencimento"),
            sourceWalletId: z.number().int().positive().optional().describe("Origem da transferência ao pagar investimento"),
            destinationWalletId: z.number().int().positive().optional().describe("Destino da transferência ao pagar investimento"),
            categoryId: z.number().int().positive().nullable().optional().describe("Categoria ao pagar"),
        },
        async (args) => {
            const { workspaceId } = getMcpContext();
            const existing = await expenseRepository.getExpenseById(args.id, workspaceId);
            if (!existing) {
                throw new Error("Despesa não encontrada");
            }
            return expenseService.updatePaidStatus({
                id: args.id,
                paid: args.paid,
                paymentMethodId: args.paymentMethodId ?? null,
                date: args.date,
                amount: args.amount ?? existing.amount,
                settleInvoice: args.settleInvoice,
                sourceWalletId: args.sourceWalletId,
                destinationWalletId: args.destinationWalletId,
                categoryId: args.categoryId,
            }, workspaceId);
        }
    );

    registerTool(
        server,
        "get_invoice_cycle",
        "Conta e soma as despesas não pagas do mesmo método de fatura e mesmo vencimento. Use antes de set_expense_paid com settleInvoice para pagar toda a fatura.",
        {
            id: z.number().int().positive().describe("ID de uma despesa do ciclo"),
        },
        async ({ id }) => {
            const { workspaceId } = getMcpContext();
            return expenseService.getInvoiceCycle(id, workspaceId);
        }
    );

    registerTool(
        server,
        "delete_expense",
        "Remove uma despesa (soft-delete). Se estava paga, estorna a carteira ou a transferência do investimento. scope later remove esta parcela e as seguintes do mesmo grupo. Não apaga o template recorrente — use delete_recurring.",
        {
            id: z.number().int().positive().describe("ID da despesa"),
            scope: z.enum(["later"]).optional().describe("later remove esta parcela e as seguintes"),
        },
        async ({ id, scope }) => {
            const { workspaceId } = getMcpContext();
            return expenseService.deleteExpense(id, workspaceId, scope);
        }
    );
}
