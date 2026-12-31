import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { getMcpContext } from "../context";
import { memberIdFilterField, monthField, registerTool } from "../registerTool";
import { dashboardService } from "../services";

export function registerMonthTools(server: McpServer): void {
    registerTool(
        server,
        "get_month_summary",
        "Resumo do mês no espaço do token. Receitas previstas (projectedIncome) são as receitas com projected=true no mês (COALESCE due_date, date, month_start, created_at), pagas ou não, recorrentes ou avulsas. Sem vencimento e sem data, month_start é o mês informado na criação. Sem Prevista fica fora da previsão; recebida entra em paidIncome/confirmedBalance. materializedRecurringIncome continua no resumo só como as recorrentes de receita materializadas. Despesas previstas são só a soma dos tetos (cap) das categorias do mês. materializedRecurringExpenses continua no resumo como a soma das recorrentes de despesa materializadas e não entra nesse total nem no projectedBalance. projectedBalance = receitas previstas − despesas previstas. confirmedBalance = recebido − pago. Estimativas restantes continuam em categoryEstimateRemaining, fora do saldo previsto. Use para 'como está o mês' ou 'cabe no teto'. Não lista vencimentos — use get_month_dues. Não lista lançamentos — use list_expenses / list_incomes. Abrir o mês materializa recorrentes, como o dashboard. memberId opcional filtra totais e gasto vs teto pela filiação; tetos das categorias continuam os do espaço.",
        { month: monthField, memberId: memberIdFilterField },
        async ({ month, memberId }) => {
            const { workspaceId } = getMcpContext();
            return dashboardService.getSummary(month, workspaceId, memberId);
        }
    );

    registerTool(
        server,
        "get_month_dues",
        "Vencimentos do mês (receitas e despesas com data de vencimento). Não inclui estimativas de categoria. Use para pendências por data. Visão agregada do mês é get_month_summary. month = yyyy-MM. Abrir o mês materializa recorrentes. memberId opcional filtra pela filiação.",
        { month: monthField, memberId: memberIdFilterField },
        async ({ month, memberId }) => {
            const { workspaceId } = getMcpContext();
            return dashboardService.getDueTransactions(month, workspaceId, memberId);
        }
    );
}
