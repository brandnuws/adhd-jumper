import { createInterface } from 'node:readline';
import { BACK_KEY, formatJump, formatPlace, formatTabs } from "../core/format.js";
import { obj, parseJson, str } from "../core/json.js";
import { goHome, jump, jumpTo, openTabs } from "../core/jump.js";
const caller = process.env.ORCA_TERMINAL_HANDLE ?? null;
const DEFAULT_PROTOCOL = '2025-06-18';
const INSTRUCTIONS = 'ADHD-jumper moves the user\'s Orca view between open tabs. When the user wants to go to, open, show or jump to ' +
    'another tab or session ("아까 ~하던 탭", "~ 띄워줘", "~로 가자", "점프"), call `jump` right away instead of searching ' +
    `yourself. The tab that calls a tool becomes "home"; the user returns with ${BACK_KEY}. Reply in one short line.`;
const TOOLS = [
    {
        name: 'jump',
        description: 'Find the open Orca tab that matches a topic (tab titles, agents\' last replies, full conversation search) and switch the ' +
            'user\'s view to it. query: only the key words from what the user said, joined by spaces, with both Korean and English ' +
            'spellings (e.g. "레디스 redis 스트림 stream"). Jumps only when one tab clearly wins; otherwise returns numbered ' +
            'options: ask the user which one, then call jump_to.',
        inputSchema: {
            type: 'object',
            properties: { query: { type: 'string', description: 'Key words, Korean and English spellings together.' } },
            required: ['query'],
        },
        run: async (args) => {
            const query = str(args.query) ?? '';
            return formatJump(query, await jump(query, caller));
        },
    },
    {
        name: 'jump_to',
        description: 'Switch to one tab from the last `jump` options: pass its number ("2") or its [handle] (term_…).',
        inputSchema: {
            type: 'object',
            properties: { target: { type: 'string', description: 'Option number or terminal handle.' } },
            required: ['target'],
        },
        run: async (args) => `${formatPlace('↗ 점프:', await jumpTo(str(args.target) ?? '', caller))}\n복귀: ${BACK_KEY}`,
    },
    {
        name: 'home',
        description: 'Switch the user\'s view back to the home tab (the tab that last called ADHD-jumper).',
        inputSchema: { type: 'object', properties: {} },
        run: async () => {
            const home = await goHome();
            return home ? formatPlace('⌂ 홈:', home) : '아직 홈이 없어요.';
        },
    },
    {
        name: 'tabs',
        description: 'List the open Orca tabs grouped by workspace, optionally filtered by words. Does not move the view.',
        inputSchema: {
            type: 'object',
            properties: { filter: { type: 'string', description: 'Optional words to filter titles and workspaces.' } },
        },
        run: async (args) => formatTabs(await openTabs(str(args.filter) ?? undefined)),
    },
];
function send(message) {
    process.stdout.write(`${JSON.stringify(message)}\n`);
}
async function callTool(params) {
    const tool = TOOLS.find((t) => t.name === str(params?.name));
    if (!tool)
        return { content: [{ type: 'text', text: `unknown tool ${str(params?.name) ?? ''}` }], isError: true };
    try {
        const text = await tool.run(obj(params?.arguments) ?? {});
        return { content: [{ type: 'text', text }] };
    }
    catch (error) {
        const text = error instanceof Error ? error.message : String(error);
        return { content: [{ type: 'text', text }], isError: true };
    }
}
async function handle(message) {
    const id = message.id;
    if (id === undefined)
        return;
    const params = obj(message.params);
    switch (message.method) {
        case 'initialize':
            send({
                jsonrpc: '2.0',
                id,
                result: {
                    protocolVersion: str(params?.protocolVersion) ?? DEFAULT_PROTOCOL,
                    capabilities: { tools: {} },
                    serverInfo: { name: 'adhd-jumper', version: '0.2.3' },
                    instructions: INSTRUCTIONS,
                },
            });
            return;
        case 'tools/list':
            send({
                jsonrpc: '2.0',
                id,
                result: { tools: TOOLS.map(({ name, description, inputSchema }) => ({ name, description, inputSchema })) },
            });
            return;
        case 'tools/call':
            send({ jsonrpc: '2.0', id, result: await callTool(params) });
            return;
        case 'ping':
            send({ jsonrpc: '2.0', id, result: {} });
            return;
        default:
            send({ jsonrpc: '2.0', id, error: { code: -32601, message: `unknown method ${str(message.method) ?? ''}` } });
    }
}
createInterface({ input: process.stdin }).on('line', (line) => {
    const message = obj(parseJson(line) ?? undefined);
    if (message)
        void handle(message);
});
