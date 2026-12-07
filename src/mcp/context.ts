import { AsyncLocalStorage } from "async_hooks";

export type McpContext = {
    userId: number;
    workspaceId: number;
    tokenId: number;
    memberId: number;
};

const mcpContext = new AsyncLocalStorage<McpContext>();

export function runWithMcpContext<T>(context: McpContext, fn: () => Promise<T>): Promise<T> {
    return mcpContext.run(context, fn);
}

export function getMcpContext(): McpContext {
    const store = mcpContext.getStore();
    if (!store) {
        throw new Error("Contexto MCP indisponível");
    }
    return store;
}
