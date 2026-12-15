---
name: gooftoken
description: GoofToken 账号、额度、模型目录、网页搜索与 Cursor BYOK 配置。用户询问 GoofToken 登录/退出、额度、模型选择、Cursor 自定义模型或 BYOK 配置，或需要联网搜索时使用。
---

# GoofToken for Cursor

- 优先使用 GoofToken MCP 工具：`gooftoken_status`、`gooftoken_login`、`gooftoken_login_check`、`gooftoken_usage`、`gooftoken_models`、`gooftoken_web_search`、`gooftoken_logout`。
- 需要联网检索时调用 `gooftoken_web_search`（Cursor 原生搜索不会被替换）。
- 登录：调用 `gooftoken_login`，把授权链接和验证码交给用户；用户确认后调用 `gooftoken_login_check`。
- Cursor 模型接入只能手动 BYOK：提醒用户在 Settings → Models 填入 OpenAI API Key，开启 `Override OpenAI Base URL` 为 `https://code.gooftoken.cloud/v1`，并用 “+ Add Custom Model” 输入 `gooftoken_models` 返回的精确调用 ID（如 `deepseek-v4-pro-standard`）。扩展与插件无法向 Cursor Chat 注入模型。
- 绝不输出、回显或写入 API Key；不要修改 Cursor 的 `state.vscdb` 或在 MCP 配置中写 Key。Key 只保存在 `~/.gooftoken/cursor/state.json`（0600），由 MCP 服务读取。
- 可提示用户使用扩展命令：`GoofToken: 复制 BYOK 配置`、`GoofToken: 复制 MCP 配置`、`GoofToken: 打开 Cursor 设置`。
- 限制：仅本地 Chat/Agent 支持 BYOK，请求经 Cursor 后端（Cursor 可见 Key）；Plus/Free 不支持；Teams/Enterprise 管理员可禁用；只支持 OpenAI 兼容路径；GoofToken 网关必须公网可达。
- 不提供远控能力。
