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
import type { Context } from '@deepseek-ai/cordis';
export declare const name = "dsh-asc";
export declare const inject: string[];
interface AscOutput {
    ok: boolean;
    exitCode: number;
    stdout: string;
    stderr: string;
}
/** Core runner — exported for direct testing. */
export declare function runAsc(argv: string[], cwd?: string): Promise<AscOutput>;
export declare function apply(ctx: Context): void;
export {};
