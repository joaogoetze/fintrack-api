import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { registerAllTools } from "./tools";

const INSTRUCTIONS = `Fintrack: finanças pessoais e compartilhadas. O espaço já está no token de API; não peça workspaceId.

Formatos: mês yyyy-MM; data só-dia yyyy-MM-dd. amount é valor de lançamento; balance é estoque da carteira; no dashboard confirmedBalance (recebido − pago) e projectedBalance (receitas Prevista no mês − soma dos tetos). projectedIncome é a soma das receitas com projected=true no mês (COALESCE due_date, date, month_start, created_at), pagas ou não. Sem vencimento e sem data, month_start é o mês informado na criação. Despesas previstas são só a soma dos tetos. Sem Prevista não entra em projectedBalance. Nas recorrentes, netAmount é o líquido dos templates.

Vocabulário:
- Categoria classifica despesa. Estimativa mensal (estimatedAmount na categoria) é o padrão. Estimativa deste mês é o teto do mês (set_month_estimate). O padrão vale só para meses que ainda não têm linha. Vazio no teto do mês grava sem teto e a abertura não recria a linha. Não é despesa e não mexe em carteira. No resumo, estimatedAmount/cap é o teto do mês. Restante = max(0, teto − gasto pago), só despesa paga, com instância de recorrente classificada. Lançamento a pagar não entra.
- Método de pagamento: immediate e invoice ligam a uma carteira e só se criam ou removem em create_wallet / update_wallet (methods). O rótulo é o tipo e a carteira, sem nome próprio. immediate debita ao pagar. invoice é fatura: a compra não mexe no saldo. Investimento é único no espaço, não se cadastra, sempre aparece em list_payment_methods; origem e destino ficam na despesa (walletId e destinationWalletId), obrigatórios ao pagar e opcionais no lançamento a pagar. Conta no mês e ao pagar gera transferência.
- Não use "reserva" para planejamento de categoria. "Reserva de emergência" só como exemplo de transferência entre carteiras.
- Vencimentos são lançamentos com data de vencimento no mês, não estimativas.
- Recorrentes na aba Recorrentes são templates. A partir de é o mês no dia 1. Instâncias nascem ao abrir/listar o mês e herdam método (despesa) ou carteira (receita).

Quando usar qual tool:
- Visão do mês → get_month_summary. Pendências por data → get_month_dues.
- Padrão da categoria → create_category ou update_category. Teto de um mês → set_month_estimate. Nunca create_expense para planejar teto.
- Lançar gasto → create_expense com paymentMethodId. Imediato: a carteira sai do método. Fatura: purchasedAt e installmentCount, sem paid; amount é a parcela. Investimento: walletId e destinationWalletId obrigatórios ao pagar.
- Pagar despesa → set_expense_paid. settleInvoice paga toda a fatura do mesmo método e vencimento (antes: get_invoice_cycle). Investimento exige origem e destino.
- Receber receita → set_income_paid com walletId. Receita não usa método.
- Todo mês igual → create_recurring. Despesa leva paymentMethodId; receita leva walletId.
- Mover dinheiro entre carteiras → create_transfer.
- Templates → list_recurring. Instâncias do mês → list_expenses / list_incomes.
- Filtro Membro: memberId opcional nas listagens (despesas, receitas, recorrentes, carteiras, métodos, resumo e vencimentos). Sem query = espaço todo. Categorias e transferências não filtram.

Não existem via MCP: convites, membros, renomear espaço, tema, goals.`;

export function createFintrackMcpServer(): McpServer {
    const server = new McpServer(
        { name: "fintrack", version: "1.0.0" },
        { instructions: INSTRUCTIONS }
    );
    registerAllTools(server);
    return server;
}
