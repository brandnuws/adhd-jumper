import path from 'node:path';
import { arr, num, obj, str } from "./json.js";
import { cleanTitle } from "./normalize.js";
import { runOrca } from "./orca-cli.js";
const AGENT_STATES = ['working', 'blocked', 'waiting', 'done'];
function agentState(value) {
    return AGENT_STATES.find((s) => s === value) ?? null;
}
function collectHandles(node, into) {
    if (Array.isArray(node)) {
        node.forEach((child) => collectHandles(child, into));
        return;
    }
    const o = obj(node);
    if (!o)
        return;
    const handle = str(o.handle);
    if (o.type === 'terminal' && handle)
        into.push(handle);
    Object.values(o).forEach((child) => collectHandles(child, into));
}
export function tabTitlesByHandle(layouts) {
    const titles = new Map();
    const walk = (node) => {
        if (Array.isArray(node)) {
            node.forEach(walk);
            return;
        }
        const o = obj(node);
        if (!o)
            return;
        if (o.type === 'group') {
            for (const tab of arr(o.tabs)) {
                const t = obj(tab);
                const title = str(t?.title);
                if (!t || !title)
                    continue;
                const handles = [];
                collectHandles(t.panes, handles);
                handles.forEach((h) => titles.set(h, title));
            }
        }
        Object.values(o).forEach(walk);
    };
    walk(layouts);
    return titles;
}
function agentsByPaneKey(agents) {
    const byPane = new Map();
    for (const entry of arr(agents?.agents)) {
        const a = obj(entry);
        const paneKey = str(a?.paneKey);
        if (!a || !paneKey)
            continue;
        byPane.set(paneKey, {
            agent: str(a.agent),
            state: agentState(a.state),
            lastMessage: str(a.lastAssistantMessage)?.slice(0, 300) ?? null,
        });
    }
    return byPane;
}
export function buildTabs(terminals, agents) {
    const titles = tabTitlesByHandle(terminals.visualLayouts);
    const byPane = agentsByPaneKey(agents);
    const tabs = [];
    for (const entry of arr(terminals.terminals)) {
        const t = obj(entry);
        const handle = str(t?.handle);
        const worktreePath = str(t?.worktreePath) ?? '';
        if (!t || !handle || t.orphaned === true)
            continue;
        const tabId = str(t.tabId);
        const leafId = str(t.leafId);
        const paneKey = tabId && leafId ? `${tabId}:${leafId}` : null;
        const info = paneKey ? byPane.get(paneKey) : undefined;
        const paneTitle = str(t.paneTitle);
        const baseTitle = cleanTitle(titles.get(handle) ?? str(t.title) ?? '');
        tabs.push({
            handle,
            tabId: tabId ?? handle,
            paneKey,
            tabTitle: paneTitle ? `${baseTitle} · ${paneTitle}` : baseTitle,
            workspace: path.basename(worktreePath),
            worktreePath,
            agent: info?.agent ?? str(t.agentIdentity),
            state: info?.state ?? null,
            lastMessage: info?.lastMessage ?? null,
            lastOutputAt: num(t.lastOutputAt),
        });
    }
    return tabs;
}
export async function listTabs() {
    const [terminals, agents] = await Promise.all([
        runOrca(['terminal', 'list', '--include-visual-layouts']),
        runOrca(['agent', 'list']).catch(() => null),
    ]);
    return buildTabs(terminals, agents);
}
export function parseHits(result) {
    return arr(result.hits).flatMap((entry, index) => {
        const title = str(obj(entry)?.title);
        return title ? [{ title: cleanTitle(title), rank: index + 1 }] : [];
    });
}
export async function searchSessions(query) {
    try {
        return parseHits(await runOrca(['search', query, '--limit', '8']));
    }
    catch {
        return [];
    }
}
