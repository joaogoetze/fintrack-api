import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { getMcpContext } from "../context";
import { registerTool, registerToolNoArgs } from "../registerTool";
import { walletService } from "../services";

export function registerWalletTools(server: McpServer): void {
    registerToolNoArgs(
        server,
        "list_wallets",
        "Lista carteiras do espaço e o total dos saldos (balance = estoque da carteira, não o saldo previsto do mês). Use antes de pagar despesa, receber receita ou criar transferência.",
        async () => {
            const { workspaceId } = getMcpContext();
            return walletService.getWallets(workspaceId);
        }
    );

    registerTool(
        server,
        "create_wallet",
        "Cria uma carteira. balance é o estoque inicial. Para mover dinheiro entre carteiras use create_transfer, não duas despesas.",
        {
            name: z.string().min(1).describe("Nome da carteira"),
            balance: z.number().describe("Saldo inicial da carteira"),
        },
        async ({ name, balance }) => {
            const { workspaceId } = getMcpContext();
            return walletService.createWallet({ name, balance, workspaceId });
        }
    );

    registerTool(
        server,
        "update_wallet",
        "Altera nome e/ou saldo de uma carteira. Ajuste direto de estoque; para pagar lançamento use set_expense_paid / set_income_paid; para mover entre carteiras use create_transfer.",
        {
            id: z.number().int().positive().describe("ID da carteira"),
            name: z.string().min(1).describe("Nome"),
            balance: z.number().describe("Saldo da carteira"),
        },
        async (args) => walletService.updateWallet(args)
    );

    registerTool(
        server,
        "delete_wallet",
        "Remove uma carteira (soft-delete). Não use para zerar saldo — isso é update_wallet ou transferência.",
        {
            id: z.number().int().positive().describe("ID da carteira"),
        },
        async ({ id }) => walletService.deleteWallet(id)
    );
}
