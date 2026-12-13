import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { getMcpContext } from "../context";
import { registerTool, monthField } from "../registerTool";
import { dashboardService } from "../services";

export function registerMonthTools(server: McpServer): void {
    registerTool(
        server,
        "get_month_summary",
        "Resumo do mês no espaço do token. Receitas previstas (materializedRecurringIncome) são só recorrentes de receita já materializadas; receita avulsa entra em paidIncome/confirmedBalance e fica fora da previsão. Despesas previstas são só a soma dos tetos (cap) das categorias do mês. materializedRecurringExpenses continua no resumo como a soma das recorrentes de despesa materializadas e não entra nesse total nem no projectedBalance. projectedBalance = receitas previstas − despesas previstas. confirmedBalance = recebido − pago. Estimativas restantes continuam em categoryEstimateRemaining, fora do saldo previsto. Use para 'como está o mês' ou 'cabe no teto'. Não lista vencimentos — use get_month_dues. Não lista lançamentos — use list_expenses / list_incomes. Abrir o mês materializa recorrentes, como o dashboard.",
        { month: monthField },
        async ({ month }) => {
            const { workspaceId } = getMcpContext();
            return dashboardService.getSummary(month, workspaceId);
        }
    );

    registerTool(
        server,
        "get_month_dues",
        "Vencimentos do mês (receitas e despesas com data de vencimento). Não inclui estimativas de categoria. Use para pendências por data. Visão agregada do mês é get_month_summary. month = yyyy-MM. Abrir o mês materializa recorrentes.",
        { month: monthField },
        async ({ month }) => {
            const { workspaceId } = getMcpContext();
            return dashboardService.getDueTransactions(month, workspaceId);
        }
    );
}
