---
description: 查看 GoofToken 账号、额度与模型，并给出 Cursor BYOK 手动配置步骤
argument-hint: "[status|usage|models|byok]"
---

按用户意图处理 GoofToken 请求：

1. 先调用 `gooftoken_status` 与 `gooftoken_usage`，用中文简要汇报登录状态、档位、周/月额度与余额。
2. 需要模型信息或配置 BYOK 时调用 `gooftoken_models`，列出可调用 ID（精确、可直接复制）。
3. 给出 Cursor 手动步骤：Settings → Models → 填 OpenAI API Key → 开启 `Override OpenAI Base URL` 并填 `https://code.gooftoken.cloud/v1` → “+ Add Custom Model” 输入模型 ID。说明扩展无法注入模型、Key 会经 Cursor 后端转发、Plus/Free 不支持。
4. 用户要求联网搜索时调用 `gooftoken_web_search`，并附上来源链接。
5. 任何情况下都不要输出或回显 API Key；不要修改 `state.vscdb` 或写入 Cursor MCP 配置中的 Key。
