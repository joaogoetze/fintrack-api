import { assertMemberInWorkspace } from "../utils/member";
import { getMcpContext } from "./context";

export async function resolveToolMember(informed?: number | null): Promise<number> {
    const { memberId, workspaceId } = getMcpContext();
    if (informed == null) return memberId;
    const resolved = await assertMemberInWorkspace(informed, workspaceId);
    return resolved ?? memberId;
}
