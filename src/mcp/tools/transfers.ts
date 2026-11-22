import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { getMcpContext } from "../context";
import { dateField, registerTool } from "../registerTool";
import { transferService } from "../services";

export function registerTransferTools(server: McpServer): void {
    registerTool(
        server,
        "create_transfer",
        "Move valor entre duas carteiras do espaço. Não é despesa nem receita e não entra no saldo previsto do mês. 'Reserva de emergência' só faz sentido como descrição deste movimento, não como categoria. Não há listagem de transferências nesta versão.",
        {
            sourceWalletId: z.number().int().positive().describe("Carteira de origem"),
            destinationWalletId: z.number().int().positive().describe("Carteira de destino; diferente da origem"),
            amount: z.number().positive().describe("Valor positivo a mover"),
            date: dateField.describe("Data da transferência yyyy-MM-dd"),
            description: z.string().nullable().optional().describe("Ex. Reserva de emergência"),
        },
        async (args) => {
            const { workspaceId } = getMcpContext();
            return transferService.createTransfer({ ...args, workspaceId });
        }
    );
}
