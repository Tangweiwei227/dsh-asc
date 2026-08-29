/**
 * dsh-asc — App Store Connect CLI (asc) tool for DeepSeek Harness.
 *
 * Registers a single `asc` tool: a structured, JSON-friendly wrapper around the
 * open-source `asc` binary (https://asccli.sh — github.com/rorkai/App-Store-Connect-CLI).
 *
 * Design decisions:
 *   - `execFile('asc', argv, ...)` runs the binary WITHOUT a shell, so a
 *     model-supplied argv can never inject shell metacharacters.
 *   - asc is non-interactive by design and emits JSON when stdout is not a TTY,
 *     so piped results come back as parseable JSON automatically.
 *   - asc's own safety rails stay intact: destructive operations require an
 *     explicit `--confirm` flag, and credentials come from `asc auth login`,
 *     `~/.asc/config.json`, or `ASC_*` environment variables (all inherited).
 *
 * This mirrors the `dsh-unit-converter` plugin pattern: Cordis plugin entry +
 * `inject = ['tools']` + `ctx.tools.register(defineTool({...}))`.
 */
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { defineTool, ToolArgsError } from '@deepseek-ai/dsh-tools';
export const name = 'dsh-asc';
export const inject = ['tools'];
const execFileAsync = promisify(execFile);
/** asc listings can be large; cap the buffered stdout at 64 MB. */
const MAX_BUFFER = 64 * 1024 * 1024;
/** Give long-running asc workflows (uploads, waits) room to finish. */
const EXEC_TIMEOUT_MS = 290_000;
const TOOL_TIMEOUT_MS = 300_000;
/** Best-effort JSON parse; returns undefined when stdout is not pure JSON. */
function tryParseJson(text) {
    const trimmed = text.trim();
    if (!trimmed)
        return undefined;
    try {
        return JSON.parse(trimmed);
    }
    catch {
        return undefined;
    }
}
/** Truncate long output for the rendered card without hiding the error tail. */
function clip(text, max = 4000) {
    if (text.length <= max)
        return text;
    return `${text.slice(0, max)}\n… [truncated ${text.length - max} chars]`;
}
/** Core runner — exported for direct testing. */
export async function runAsc(argv, cwd) {
    try {
        const { stdout, stderr } = await execFileAsync('asc', argv, {
            cwd,
            timeout: EXEC_TIMEOUT_MS,
            maxBuffer: MAX_BUFFER,
            env: process.env,
        });
        return { ok: true, exitCode: 0, stdout, stderr };
    }
    catch (err) {
        // child_process errors carry the exit code and captured streams.
        const e = err;
        return {
            ok: false,
            exitCode: typeof e.code === 'number' ? e.code : -1,
            stdout: e.stdout ?? '',
            stderr: e.stderr ?? String(err?.message ?? err),
        };
    }
}
export function apply(ctx) {
    ctx.tools.register(defineTool({
        name: 'asc',
        description: 'Run the open-source `asc` (App Store Connect CLI) tool and return its result. ' +
            'Pass the command tokens as an array of strings — everything that would follow `asc` on the shell, ' +
            'e.g. ["apps","list"], ["builds","upload","--app","123","--ipa","build.ipa"], ["metadata","pull","--app","123"]. ' +
            'Output defaults to JSON (asc auto-detects non-interactive); add "--output table" or "--output markdown" for human-readable text. ' +
            'Destructive actions require an explicit "--confirm" flag (asc enforces this). ' +
            'Authentication uses credentials from `asc auth login`, ~/.asc/config.json, or ASC_* environment variables (ASC_KEY_ID, ASC_ISSUER_ID, ASC_PRIVATE_KEY, ASC_PRIVATE_KEY_B64, ...). ' +
            'Use ["auth","status"] to check the active profile.',
        parameters: {
            args: {
                type: 'array',
                required: true,
                items: { type: 'string' },
                description: 'asc 命令 token 数组（不含 `asc` 本身）。示例：["apps","list"]、["builds","upload","--app","123","--ipa","x.ipa"]、["search","submit app for review"]。',
            },
            cwd: {
                type: 'string',
                description: '可选：asc 进程的工作目录（默认当前会话工作目录）。',
            },
        },
        output: {
            schema: {
                type: 'object',
                additionalProperties: false,
                properties: {
                    ok: { type: 'boolean', required: true, description: 'exit code === 0 时为 true。' },
                    exitCode: { type: 'number', required: true, description: 'asc 进程退出码；进程无法启动时为 -1。' },
                    stdout: { type: 'string', required: true, description: '标准输出原文（asc 非交互时默认是 JSON）。' },
                    stderr: { type: 'string', required: true, description: '标准错误原文。' },
                },
            },
            render: (_args, value) => {
                const v = value;
                const status = v.ok ? 'ok' : `exit ${v.exitCode}`;
                const parsed = tryParseJson(v.stdout);
                if (parsed !== undefined && typeof parsed === 'object') {
                    return [{ type: 'text', text: `asc ${status}:\n${clip(JSON.stringify(parsed, null, 2))}` }];
                }
                const body = (v.stdout || v.stderr).trim();
                return [{ type: 'text', text: `asc ${status}:\n${clip(body)}` }];
            },
        },
        execute: async (args) => {
            const argv = args.args;
            const cwd = args.cwd;
            if (!Array.isArray(argv) || argv.length === 0) {
                throw new ToolArgsError([
                    '`args` must be a non-empty array of asc command tokens, e.g. ["apps","list"].',
                ]);
            }
            return runAsc(argv.map(String), cwd);
        },
        timeoutMs: TOOL_TIMEOUT_MS,
    }));
}
