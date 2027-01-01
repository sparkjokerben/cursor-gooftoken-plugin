# cursor-gooftoken-plugin

Cursor（2026-12 更名 Grok Build，仍兼容 VS Code 扩展）的 GoofToken 集成：设备码登录、额度、模型目录、BYOK 手动引导、MCP 与网页搜索。**不提供远控**。

共享逻辑来自 `packages/gooftoken-harness-core`：issuer `https://www.gooftoken.cloud`、client_id `cursor-gooftoken-plugin`、网关 `https://code.gooftoken.cloud`。默认 client_id 可用 `GOOFTOKEN_CLIENT_ID` 或 CLI `--client-id` 覆盖。

## 交付形态

| 形态 | 位置 | 能力 |
| --- | --- | --- |
| VS Code 兼容扩展 | `package.json` + `src/extension.ts` → `dist/extension.cjs` | 侧边栏 TreeView、状态栏、命令面板、QuickPick 多选模型、复制 Key / BYOK 配置 / MCP 配置、打开 Cursor 设置、尝试 `vscode.cursor.mcp.registerServer` |
| Cursor Plugin | `.cursor-plugin/plugin.json`、`skills/`、`commands/`、`mcp.json` | Skill、斜杠命令、自动挂载 MCP（只读状态文件，不含 Key） |
| CLI | `bin/cli.mjs` | `login` / `logout` / `status` / `usage` / `models` / `search` / `setup` / `mcp` |
| MCP server | `bin/mcp.mjs` | 复用核心 `runMcpServer`，暴露账号、额度、模型、网页搜索工具 |

## 构建与校验

```bash
pnpm --filter cursor-gooftoken-plugin typecheck
pnpm --filter cursor-gooftoken-plugin test
pnpm --filter cursor-gooftoken-plugin lint
pnpm --filter cursor-gooftoken-plugin build   # 生成 dist/extension.cjs、bin/cli.mjs、bin/mcp.mjs
```

`scripts/build.mjs` 优先使用本地 `esbuild`；worktree 没有本地依赖时会回退到父仓库 `.pnpm` 中的 esbuild，也可用 `ESBUILD_BIN` 指定。

## 安装

公开仓 `https://github.com/sparkjokerben/cursor-gooftoken-plugin` 的 GitHub Release 附带 VS Code 兼容扩展 `*.vsix`，npm 包为 `cursor-gooftoken-plugin`（包含 CLI、MCP、扩展与 Cursor Plugin 文件）。以下为本地构建与安装步骤。

### Cursor Plugin（本地目录）

```bash
pnpm --filter cursor-gooftoken-plugin build
mkdir -p ~/.cursor/plugins/local/cursor-gooftoken-plugin
rsync -a --delete --exclude node_modules --exclude .git \
  packages/cursor-gooftoken-plugin/ ~/.cursor/plugins/local/cursor-gooftoken-plugin/
```

Cursor 会拒绝指向插件目录外的符号链接，因此需要复制到本地插件目录；更新插件后重新执行复制并重启 Cursor。重启后在 Customize → Plugins 确认加载。`mcp.json` 通过 `${CURSOR_PLUGIN_ROOT}/bin/mcp.mjs` 启动 MCP。发布到 cursor.com marketplace 需走官方审核（本包只包含 `.cursor-plugin/plugin.json` 等所需文件）。

### VS Code 兼容扩展（Cursor）

Cursor 的扩展来自 Open VSX，也支持侧载 VSIX：

```bash
pnpm --filter cursor-gooftoken-plugin build
(cd packages/cursor-gooftoken-plugin && npx @vscode/vsce package)   # 生成 cursor-gooftoken-plugin-<version>.vsix
```

在 Cursor 中执行 “Extensions: Install from VSIX...” 选择该文件，或发布到 Open VSX 后搜索安装。扩展启动后自动显示 GoofToken 侧边栏和状态栏，并尝试注册本地 MCP。

## 登录与状态文件

- 扩展命令 `GoofToken: 登录`：申请设备码、打开授权页、轮询直至完成，随后自动获取 AI API Key。
- CLI：`node bin/cli.mjs login`（`--no-browser` 只打印链接；`--manual-key` 从 stdin 读取，或 `--manual-key-file <path>` 保存手动 Key）。
- 状态文件默认 `~/.gooftoken/cursor/state.json`（目录 0700、文件 0600），保存 OIDC grant 与 API Key。可用环境变量 `GOOFTOKEN_STATE`、CLI `--state` 或设置 `gooftokenCursor.statePath` 覆盖。
- 扩展、CLI 与 MCP 共用该状态文件，因此 **Key 不写入 Cursor 配置**，MCP 子进程直接读取状态文件。

## Cursor BYOK 手动步骤（必须由用户完成）

Cursor 没有实现 VS Code LM API，扩展**不能**向 Cursor Chat 注册模型；`state.vscdb` 也没有扩展写入口，且手动修改会被覆盖。扩展只做引导与复制：

1. 打开 Cursor Settings → Models（扩展命令 `GoofToken: 打开 Cursor 设置`，或 `GoofToken: 复制 BYOK 配置`）。
2. 在 OpenAI API Key 填入 GoofToken API Key（`GoofToken: 复制 API Key`，或 `GoofToken: 复制 BYOK 配置` 同时复制 Base URL + Key）。
3. 开启 `Override OpenAI Base URL`，填入 `https://code.gooftoken.cloud/v1`。
4. 点击 “+ Add Custom Model”，输入 GoofToken 模型目录中的**精确调用 ID**（如 `deepseek-v4-pro-standard`；`GoofToken: 复制模型 ID` / `GoofToken: 选择模型` 可多选后复制）。
5. 保存后在本地 Chat/Agent 中选择自定义模型。

CLI `setup` 只保存模型选择并打印 BYOK 指引与 MCP JSON，不尝试写 Cursor 配置：

```bash
node bin/cli.mjs setup --models deepseek-v4-pro-standard,claude-sonnet-5-standard
node bin/cli.mjs setup --json
```

## MCP 与网页搜索

MCP 配置位置：项目 `.cursor/mcp.json`、全局 `~/.cursor/mcp.json`（顶层 `mcpServers`），或 Cursor Plugin 根目录 `mcp.json`。扩展命令 `GoofToken: 复制 MCP 配置` 可复制不含 Key 的片段；`GoofToken: 注册 MCP 服务器` 与扩展启动时会尝试调用 `vscode.cursor.mcp.registerServer({name, server:{command,args,env}})`。

MCP 工具（来自共享核心）：

- `gooftoken_status`、`gooftoken_login`、`gooftoken_login_check`、`gooftoken_logout`
- `gooftoken_usage`、`gooftoken_models`
- `gooftoken_web_search`：通过 GoofToken 网关的 `gt-search` 搜索网页，返回标题、链接与摘要。Cursor 原生搜索无法被替换，需要联网检索时由 Agent 显式调用该工具。

## 限制

- 扩展不能注入模型（Cursor 无 VS Code LM API）；模型接入只能手动 BYOK。
- 仅本地 Chat/Agent 生效；请求经 Cursor 后端代发，**Cursor 会看到 GoofToken API Key**。
- Cursor Plus/Free 不支持自定义 OpenAI Base URL；Teams/Enterprise 管理员可能禁用。
- 只有 OpenAI 兼容路径，Cursor 没有 Anthropic Base URL 覆盖项；GoofToken 的 Anthropic 协议模型需在 Cursor 中按 OpenAI 兼容调用，是否全部可用以网关实际支持的 `/v1/chat/completions` 为准。
- GoofToken 网关必须公网可达；Cursor 后端会拦截私网与回环地址。
- Cursor Plugin 没有代码/UI API；本包不实现远控，不打印、不写 Key 到 Cursor 配置，不修改 `state.vscdb`。

## 卸载

- 删除扩展（Cursor Extensions 中 Uninstall）或移除 `~/.cursor/plugins/local/cursor-gooftoken-plugin`。
- 若扩展注册过 MCP，禁用/卸载时会尝试 `unregisterServer`；手动配置请从 `.cursor/mcp.json` / `~/.cursor/mcp.json` 删除 `gooftoken` 条目。
- 执行 `node bin/cli.mjs logout` 或删除 `~/.gooftoken/cursor/state.json` 清理本机登录与 Key。

## 实机验证与未验证项

- 已在 Cursor 3.34.14（Linux，`--classic`）完成扩展激活、14 个命令、侧栏树视图、状态栏、`vscode.cursor.mcp.registerServer`、CLI/MCP 设备登录与共享状态，以及本地 Cursor Plugin 加载（skill、MCP 7 个工具）的本地 mock 验证。
- `unregisterServer` 的实际移除效果、斜杠命令在 Cursor Chat 中的执行与 `deactivate` 清理未确认；`cursor.openSettings` 不存在，扩展会回退到 `workbench.action.openSettings`。
- Cursor 默认启动可能进入 Grok Build 登录墙，无账号冒烟可使用 `--classic`；Cursor 拒绝指向插件目录外的符号链接，本地插件需复制目录。
- BYOK 在 Cursor 后端对 GoofToken 网关的实际转发、鉴权与模型调用兼容性未做端到端验证（需真实 Cursor 账号与公网网关）。
- Open VSX 上架与 cursor.com marketplace 审核流程未执行。

## 许可

Apache-2.0，见 [LICENSE](./LICENSE)。
