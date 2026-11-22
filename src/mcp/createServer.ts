import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { registerAllTools } from "./tools";

const INSTRUCTIONS = `Fintrack: finanças pessoais e compartilhadas. O espaço já está no token de API; não peça workspaceId.

Formatos: mês yyyy-MM; data só-dia yyyy-MM-dd. amount é valor de lançamento; balance é estoque da carteira; no dashboard confirmedBalance (recebido − pago) e projectedBalance (receitas − despesas lançadas − estimativas restantes). Nas recorrentes, netAmount é o líquido dos templates.

Vocabulário:
- Categoria classifica despesa. Estimativa mensal (estimatedAmount) é o teto opcional da categoria, não é despesa e não mexe em carteira. Teto = estimativa (sem margem). Restante = max(0, teto − gasto no mês), gasto pago ou não.
- Não use "reserva" para planejamento de categoria. "Reserva de emergência" só como exemplo de transferência entre carteiras.
- Vencimentos são lançamentos com data de vencimento no mês, não estimativas.
- Recorrentes na aba Recorrentes são templates. Instâncias do mês nascem ao abrir/listar o mês.

Quando usar qual tool:
- Visão do mês → get_month_summary. Pendências por data → get_month_dues.
- Estimativa / teto → create_category ou update_category. Nunca create_expense para planejar ou "reservar".
- Lançar gasto ou ganho deste mês → create_expense / create_income. Pagar/receber → set_expense_paid / set_income_paid (carteira obrigatória).
- Todo mês igual → create_recurring (template). Não cria a instância; ela nasce ao listar o mês.
- Mover dinheiro entre carteiras → create_transfer.
- Templates → list_recurring. Instâncias do mês → list_expenses / list_incomes.

Não existem via MCP: convites, membros, renomear espaço, tema, goals.`;

export function createFintrackMcpServer(): McpServer {
    const server = new McpServer(
        { name: "fintrack", version: "1.0.0" },
        { instructions: INSTRUCTIONS }
    );
    registerAllTools(server);
    return server;
}
