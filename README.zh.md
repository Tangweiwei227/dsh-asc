# dsh-asc

把开源 [asc](https://asccli.sh)（App Store Connect CLI，[rorkai/App-Store-Connect-CLI](https://github.com/rorkai/App-Store-Connect-CLI)，MIT）以 DSH 原生工具的形式接入 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)。

注册一个 agent 工具 `asc`：以**结构化参数**（argv token 数组）调用本机 `asc` 二进制，返回 JSON 输出。无 shell 参与，天然防命令注入；asc 自带的 `--confirm` 护栏与 `ASC_*` 认证环境变量全部沿用。

## 前置要求

- 本机已安装 asc：`curl -fsSL https://asccli.sh/install | bash` 或 `brew install asc`
- asc 已认证：`asc auth login`（或配置 `ASC_KEY_ID` / `ASC_ISSUER_ID` / `ASC_PRIVATE_KEY` 等环境变量）

## 安装

```sh
# 本地 checkout（与 dsh-unit-converter 同款链接方式）
dsh plugin --profile web add ./dsh-asc

# 从 GitHub
dsh plugin --profile web add github:Tangweiwei227/dsh-asc
```

安装后重启 `dsh web`（或对应 profile）。

## 使用

直接对 agent 说自然语言即可，它会自动调用 `asc` 工具：

- 「列出我账号下的 app」
- 「把 build 上传到 TestFlight」
- 「拉取这个 app 的多语言元数据」
- 「查一下当前 asc 的认证状态」

## 工作原理

- 插件是普通 Cordis 插件：`inject = ['tools']` 注入 tools 服务，`ctx.tools.register(defineTool({...}))` 注册名为 `asc` 的工具。
- 用 `execFile('asc', argv, ...)` 执行，**不带 shell**，所以参数数组永远不会被解释成 shell 命令。
- asc 非交互时默认输出 JSON，结果原样回传（`stdout` / `stderr` / `exitCode` / `ok`）。
- 破坏性操作需要显式 `--confirm`（asc 自己强制），认证状态与 shell 环境共享。

## 开发

```sh
pnpm install
pnpm build    # src/ → lib/
pnpm check    # 类型检查 + 构建
```

## License

MIT
