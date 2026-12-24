import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { getMcpContext } from "../context";
import { resolveToolMember } from "../member";
import { memberIdFilterField, registerTool } from "../registerTool";
import { walletRepository, walletService } from "../services";

export function registerWalletTools(server: McpServer): void {
    registerTool(
        server,
        "list_wallets",
        "Lista carteiras do espaço, o total dos saldos e os métodos Imediato/Fatura de cada uma (balance = estoque da carteira, não o saldo previsto do mês). Use antes de pagar despesa, receber receita ou criar transferência. Transferência não filtra por membro. memberId opcional filtra carteiras da filiação; sem membro some com o filtro.",
        { memberId: memberIdFilterField },
        async ({ memberId }) => {
            const { workspaceId } = getMcpContext();
            return walletService.getWallets(workspaceId, memberId);
        }
    );

    registerTool(
        server,
        "create_wallet",
        "Cria uma carteira. balance é o estoque inicial. methods opcional: immediate e/ou invoice (fatura exige closingDay e dueDay). Imediato e Fatura só existem como marcação da carteira. O rótulo do método é o tipo e a carteira. Investimento não nasce aqui: já existe no espaço. Para mover dinheiro entre carteiras use create_transfer, não duas despesas.",
        {
            name: z.string().trim().min(1).max(80).describe("Nome da carteira. No máximo 80 caracteres"),
            balance: z.number().describe("Saldo inicial da carteira"),
            memberId: z.number().int().positive().optional().describe("Filiação no espaço. Se omitido, usa o membro do token"),
            methods: z.array(z.object({
                kind: z.enum(["immediate", "invoice"]).describe("immediate ou invoice"),
                closingDay: z.number().int().min(1).max(31).optional().describe("Dia de fechamento. Obrigatório em invoice"),
                dueDay: z.number().int().min(1).max(31).optional().describe("Dia de vencimento. Obrigatório em invoice"),
            })).optional().describe("Métodos a criar já ligados à carteira"),
        },
        async ({ name, balance, memberId, methods }) => {
            const { workspaceId } = getMcpContext();
            return walletService.createWallet({
                name,
                balance,
                workspaceId,
                memberId: await resolveToolMember(memberId),
                methods,
            });
        }
    );

    registerTool(
        server,
        "update_wallet",
        "Altera nome, saldo e/ou métodos Imediato/Fatura de uma carteira. methods substitui os métodos da carteira: omitir mantém os atuais; [] remove Imediato e Fatura (soft-delete; marcar de novo restaura). Fatura exige closingDay e dueDay. Ajuste direto de estoque; para pagar lançamento use set_expense_paid / set_income_paid; para mover entre carteiras use create_transfer.",
        {
            id: z.number().int().positive().describe("ID da carteira"),
            name: z.string().trim().min(1).max(80).describe("Nome. No máximo 80 caracteres"),
            balance: z.number().describe("Saldo da carteira"),
            memberId: z.number().int().positive().optional().describe("Filiação no espaço. Se omitido, mantém o membro atual"),
            methods: z.array(z.object({
                kind: z.enum(["immediate", "invoice"]).describe("immediate ou invoice"),
                closingDay: z.number().int().min(1).max(31).optional().describe("Dia de fechamento. Obrigatório em invoice"),
                dueDay: z.number().int().min(1).max(31).optional().describe("Dia de vencimento. Obrigatório em invoice"),
            })).optional().describe("Métodos Imediato/Fatura da carteira. Omitir mantém; [] remove"),
        },
        async (args) => {
            const { workspaceId } = getMcpContext();
            const existing = await walletRepository.getById(args.id, workspaceId);
            if (!existing) {
                throw new Error("Carteira não encontrada");
            }
            const memberId = args.memberId === undefined
                ? existing.memberId
                : await resolveToolMember(args.memberId);
            return walletService.updateWallet({ ...args, memberId }, workspaceId);
        }
    );

    registerTool(
        server,
        "delete_wallet",
        "Remove uma carteira (soft-delete) e faz soft-delete dos métodos de pagamento dela. Não use para zerar saldo — isso é update_wallet ou transferência.",
        {
            id: z.number().int().positive().describe("ID da carteira"),
        },
        async ({ id }) => walletService.deleteWallet(id)
    );
}
