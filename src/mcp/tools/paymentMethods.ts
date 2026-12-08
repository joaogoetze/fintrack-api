import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { getMcpContext } from "../context";
import { registerTool, registerToolNoArgs } from "../registerTool";
import { paymentMethodService } from "../services";

export function registerPaymentMethodTools(server: McpServer): void {
    registerToolNoArgs(
        server,
        "list_payment_methods",
        "Lista métodos de pagamento do espaço. O método liga o lançamento a uma carteira. immediate debita ao marcar pago. invoice é fatura (crédito): a compra não mexe no saldo. investment conta no mês e, ao pagar, gera transferência. A carteira não muda depois de criar.",
        async () => {
            const { workspaceId } = getMcpContext();
            return paymentMethodService.getPaymentMethods(workspaceId);
        }
    );

    registerTool(
        server,
        "create_payment_method",
        "Cria um método de pagamento. Nome único no espaço. A carteira não muda depois. Fatura exige closingDay e dueDay (fecha e vence todo dia). Não é criado junto com a carteira.",
        {
            name: z.string().trim().min(1).max(80).describe("Nome único no espaço. No máximo 80 caracteres"),
            walletId: z.number().int().positive().describe("Carteira ligada ao método"),
            kind: z.enum(["immediate", "invoice", "investment"]).optional().describe("immediate, invoice (fatura) ou investment. Padrão: immediate"),
            closingDay: z.number().int().min(1).max(31).optional().describe("Dia de fechamento da fatura"),
            dueDay: z.number().int().min(1).max(31).optional().describe("Dia de vencimento da fatura"),
        },
        async (args) => {
            const { workspaceId } = getMcpContext();
            return paymentMethodService.createPaymentMethod({ ...args, workspaceId });
        }
    );

    registerTool(
        server,
        "rename_payment_method",
        "Renomeia um método de pagamento. Não troca a carteira, o tipo nem os dias de fechamento e vencimento.",
        {
            id: z.number().int().positive().describe("ID do método"),
            name: z.string().trim().min(1).max(80).describe("Novo nome, único no espaço. No máximo 80 caracteres"),
        },
        async ({ id, name }) => {
            const { workspaceId } = getMcpContext();
            return paymentMethodService.updatePaymentMethod({ id, name }, workspaceId);
        }
    );

    registerTool(
        server,
        "delete_payment_method",
        "Remove um método de pagamento (soft-delete). Excluir a carteira também remove os métodos dela.",
        {
            id: z.number().int().positive().describe("ID do método"),
        },
        async ({ id }) => {
            const { workspaceId } = getMcpContext();
            return paymentMethodService.deletePaymentMethod(id, workspaceId);
        }
    );
}
