import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { getMcpContext } from "../context";
import { memberIdFilterField, registerTool } from "../registerTool";
import { paymentMethodService } from "../services";

export function registerPaymentMethodTools(server: McpServer): void {
    registerTool(
        server,
        "list_payment_methods",
        "Lista métodos de pagamento do espaço. Imediato e fatura ligam o lançamento a uma carteira e só se criam ou removem na carteira (create_wallet / update_wallet methods). immediate debita ao marcar pago. invoice é fatura (crédito): a compra não mexe no saldo. Investimento é único no espaço, não se cadastra e sempre aparece na lista (sem carteira): origem e destino ficam na despesa, obrigatórios ao pagar; ao pagar, gera transferência. memberId filtra pelo membro da carteira; investimento continua visível com o filtro.",
        { memberId: memberIdFilterField },
        async ({ memberId }) => {
            const { workspaceId } = getMcpContext();
            return paymentMethodService.getPaymentMethods(workspaceId, memberId);
        }
    );
}
