#!/usr/bin/env node
var __getOwnPropNames = Object.getOwnPropertyNames;
var __esm = (fn, res, err) => function __init() {
  if (err) throw err[0];
  try {
    return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
  } catch (e) {
    throw err = [e], e;
  }
};

// ../gooftoken-harness-core/src/errors.ts
function messageOf(value) {
  return value instanceof Error ? value.message : String(value);
}
var GoofTokenError;
var init_errors = __esm({
  "../gooftoken-harness-core/src/errors.ts"() {
    "use strict";
    GoofTokenError = class extends Error {
      code;
      status;
      /** OAuth/OIDC protocol error code such as `authorization_pending` or `invalid_grant`. */
      oauthError;
      constructor(code, message, options = {}) {
        super(message, options.cause === void 0 ? void 0 : { cause: options.cause });
        this.name = "GoofTokenError";
        this.code = code;
        this.status = options.status;
        this.oauthError = options.oauthError;
      }
    };
  }
});

// ../gooftoken-harness-core/src/constants.ts
function clientIdForHarness(harness) {
  const key = harness.trim();
  if (!key) return HARNESS_CLIENT_IDS.dsh;
  if (Object.prototype.hasOwnProperty.call(HARNESS_CLIENT_IDS, key)) {
    return HARNESS_CLIENT_IDS[key];
  }
  return `${key}-gooftoken-plugin`;
}
var GOOFTOKEN_ISSUER, GOOFTOKEN_GATEWAY, GOOFTOKEN_SEARCH_MODEL, GOOFTOKEN_API_KEY_NAME, HARNESS_CLIENT_IDS, DEVICE_AUTHORIZATION_PATH, TOKEN_PATH, REVOKE_PATH, USERINFO_PATH, PROVISION_PATH, DEFAULT_SCOPES, DEFAULT_INTERVAL_SECONDS, DEFAULT_EXPIRES_IN_SECONDS, DEFAULT_REQUEST_TIMEOUT_MS, USAGE_URL_TTL_MS, USAGE_SNAPSHOT_TTL_MS, MODELS_TTL_MS;
var init_constants = __esm({
  "../gooftoken-harness-core/src/constants.ts"() {
    "use strict";
    GOOFTOKEN_ISSUER = "https://www.gooftoken.cloud";
    GOOFTOKEN_GATEWAY = "https://code.gooftoken.cloud";
    GOOFTOKEN_SEARCH_MODEL = "gt-search";
    GOOFTOKEN_API_KEY_NAME = "dsh-gooftoken-plugin";
    HARNESS_CLIENT_IDS = {
      dsh: "dsh-gooftoken-plugin",
      opencode: "opencode-gooftoken-plugin",
      hermes: "hermes-gooftoken-plugin",
      openclaw: "openclaw-gooftoken-plugin",
      "openclaw-gooftoken-plugin": "openclaw-gooftoken-plugin",
      "vscode-copilot": "vscode-copilot-gooftoken-plugin",
      cursor: "cursor-gooftoken-plugin"
    };
    DEVICE_AUTHORIZATION_PATH = "/oidc/oauth2/device_authorization";
    TOKEN_PATH = "/oidc/oauth2/token";
    REVOKE_PATH = "/oidc/oauth2/revoke";
    USERINFO_PATH = "/oidc/oauth2/userinfo";
    PROVISION_PATH = "/api/v1/dsh/account/provision";
    DEFAULT_SCOPES = ["openid", "profile", "email", "offline_access"];
    DEFAULT_INTERVAL_SECONDS = 5;
    DEFAULT_EXPIRES_IN_SECONDS = 600;
    DEFAULT_REQUEST_TIMEOUT_MS = 15e3;
    USAGE_URL_TTL_MS = 5 * 6e4;
    USAGE_SNAPSHOT_TTL_MS = 3e4;
    MODELS_TTL_MS = 5 * 6e4;
  }
});

// ../gooftoken-harness-core/src/models.ts
function isDict(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function readString(value) {
  return typeof value === "string" && value.trim() ? value.trim() : void 0;
}
function readNumber(value) {
  return typeof value === "number" && Number.isFinite(value) ? value : void 0;
}
function readPositiveInt(value) {
  const number = readNumber(value);
  return number !== void 0 && Number.isInteger(number) && number > 0 ? number : void 0;
}
async function fetchGatewayModels(gatewayBaseUrl, apiKey, options = {}) {
  const fetchImpl = options.fetch ?? globalThis.fetch;
  const url = `${gatewayBaseUrl.replace(/\/+$/, "")}/v1/models`;
  const response = await fetchImpl(url, {
    headers: { authorization: `Bearer ${apiKey}`, accept: "application/json" },
    signal: AbortSignal.timeout(options.timeoutMs ?? 15e3)
  });
  if (response.status === 401 || response.status === 403) {
    throw new Error("AI API Key \u65E0\u6CD5\u8BFB\u53D6\u6A21\u578B\u76EE\u5F55\uFF0C\u8BF7\u68C0\u67E5 Key \u662F\u5426\u6709\u6548\u3001\u8D26\u53F7\u662F\u5426\u6709\u53EF\u7528\u8BA2\u9605\u3002");
  }
  if (!response.ok) throw new Error(`\u8BFB\u53D6 GoofToken \u6A21\u578B\u76EE\u5F55\u5931\u8D25\uFF08HTTP ${response.status}\uFF09\u3002`);
  const payload = await response.json();
  const rows = isDict(payload) && Array.isArray(payload.data) ? payload.data : isDict(payload) && Array.isArray(payload.models) ? payload.models : [];
  const out = [];
  const seen = /* @__PURE__ */ new Set();
  for (const row of rows) {
    if (!isDict(row)) continue;
    const id = readString(row.id) ?? readString(row.slug);
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const capabilities = isDict(row.capabilities) ? row.capabilities : void 0;
    const modalities = isDict(row.modalities) ? row.modalities : void 0;
    const rawModelType = readString(row.model_type);
    out.push({
      id,
      modelType: MODEL_TYPES.find((modelType) => modelType === rawModelType),
      baseModel: readString(row.base_model) ?? readString(row.baseModel) ?? id,
      grade: readNumber(row.grade) ?? 0,
      gradeSuffix: readString(row.grade_suffix) ?? readString(row.gradeSuffix) ?? "",
      displayName: readString(row.display_name) ?? readString(row.displayName) ?? id,
      vendor: readString(row.owned_by) ?? readString(row.vendor) ?? "",
      capabilities,
      modalities,
      contextWindow: readPositiveInt(row.context_window) ?? readPositiveInt(row.context_length) ?? readPositiveInt(row.max_input_tokens) ?? (capabilities ? readPositiveInt(capabilities.context_window) ?? readPositiveInt(capabilities.max_input_tokens) : void 0),
      maxOutputTokens: readPositiveInt(row.max_output_tokens) ?? (capabilities ? readPositiveInt(capabilities.max_output_tokens) : void 0)
    });
  }
  return out;
}
function groupModels(models) {
  const groups = /* @__PURE__ */ new Map();
  for (const model of models) {
    let group = groups.get(model.baseModel);
    if (!group) {
      group = {
        baseModel: model.baseModel,
        displayName: model.displayName,
        vendor: model.vendor,
        grades: [],
        ids: /* @__PURE__ */ new Map(),
        suffixes: /* @__PURE__ */ new Map()
      };
      groups.set(model.baseModel, group);
    }
    if (!group.grades.includes(model.grade)) group.grades.push(model.grade);
    group.ids.set(model.grade, model.id);
    group.suffixes.set(model.grade, model.gradeSuffix);
  }
  for (const group of groups.values()) group.grades.sort((a, b) => a - b);
  return [...groups.values()];
}
function modelOptionLabel(group) {
  const name = group.displayName.trim();
  return name && name !== group.baseModel ? `${name} \xB7 ${group.baseModel}` : group.baseModel;
}
function modelScore(model) {
  const id = model.id.toLowerCase();
  let score = 0;
  if (id.includes("deepseek")) score += 40;
  if (model.grade === 2) score += 30;
  else if (model.grade === 3) score += 20;
  if (id.includes("flash")) score += 10;
  return score;
}
function pickDefaultModel(models, selectedIds, preferred = "") {
  const selected = new Set(selectedIds);
  if (preferred && selected.has(preferred)) return preferred;
  const candidates = models.filter((model) => selected.has(model.id));
  return [...candidates].sort((a, b) => modelScore(b) - modelScore(a) || a.id.localeCompare(b.id))[0]?.id;
}
function preferredGrade(group) {
  return group.grades.includes(2) ? 2 : group.grades.find((grade) => grade > 0) ?? 0;
}
function defaultModelSelection(models, preferred = "") {
  const groups = groupModels(models);
  const ids = groups.flatMap((group) => {
    const grade = preferredGrade(group);
    if (grade === 0) return group.ids.size > 0 ? [[...group.ids.values()][0]] : [];
    const id = group.ids.get(grade);
    return id ? [id] : [];
  });
  return { ids, defaultModel: pickDefaultModel(models, ids, preferred) ?? ids[0] ?? "" };
}
function selectionFromIds(models, ids, preferred = "") {
  const wanted = new Set(ids.filter((id) => typeof id === "string" && id.trim()).map((id) => id.trim()));
  if (wanted.size === 0) return null;
  const available = new Set(models.map((model) => model.id));
  if ([...wanted].some((id) => !available.has(id))) return null;
  const chosen = models.filter((model) => wanted.has(model.id)).map((model) => model.id);
  return { ids: chosen, defaultModel: pickDefaultModel(models, chosen, preferred) ?? chosen[0] };
}
var MODEL_TYPES;
var init_models = __esm({
  "../gooftoken-harness-core/src/models.ts"() {
    "use strict";
    MODEL_TYPES = ["text", "image", "video", "decision", "embedding"];
  }
});

// ../gooftoken-harness-core/src/format.ts
function cny(value) {
  if (value === void 0 || !Number.isFinite(value)) return "\u2014";
  return `\xA5${value.toFixed(2)}`;
}
function usedPercent(used, limit) {
  if (!Number.isFinite(limit) || limit <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round(used / limit * 100)));
}
function countdown(seconds) {
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor(seconds % 86400 / 3600);
  const minutes = Math.floor(seconds % 3600 / 60);
  if (days > 0) return `${days} \u5929 ${hours} \u5C0F\u65F6`;
  if (hours > 0) return `${hours} \u5C0F\u65F6 ${minutes} \u5206\u949F`;
  if (minutes > 0) return `${minutes} \u5206\u949F`;
  return "\u4E0D\u5230 1 \u5206\u949F";
}
function resetIn(end, now = Date.now()) {
  if (!end) return "";
  const endMs = Date.parse(end);
  if (!Number.isFinite(endMs)) return "";
  const seconds = Math.floor((endMs - now) / 1e3);
  return seconds > 0 ? `${countdown(seconds)}\u540E\u91CD\u7F6E` : "";
}
function expiryText(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime()) || date.getUTCFullYear() <= 1) return "";
  return `${date.getMonth() + 1}\u6708${date.getDate()}\u65E5 ${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}
function formatAccount(account) {
  if (!account) return [];
  const lines = [];
  const name = account.name || account.email || (account.userId ? `\u7528\u6237 ${account.userId}` : "");
  if (name) lines.push(`\u8D26\u53F7\uFF1A${name}`);
  if (account.email) lines.push(`\u90AE\u7BB1\uFF1A${account.email}`);
  if (account.tierName || account.tierCode) lines.push(`\u6863\u4F4D\uFF1A${account.tierName || account.tierCode}`);
  if (account.keyName) lines.push(`Key\uFF1A${account.keyName}\uFF08${account.keySource === "manual" ? "\u624B\u52A8" : "\u81EA\u52A8\u7B7E\u53D1"}\uFF09`);
  return lines;
}
function formatUsage(usage, now = Date.now()) {
  const lines = [];
  const tier = usage.tier;
  const title = tier?.tierName || tier?.tierCode || usage.planName || usage.mode;
  lines.push(`GoofToken \u989D\u5EA6${title ? ` \xB7 ${title}` : ""}`);
  if (!usage.valid) lines.push("\u72B6\u6001\uFF1AKey \u5F53\u524D\u4E0D\u53EF\u7528");
  if (tier) {
    if (tier.weeklyEnabled) {
      const percent = usedPercent(tier.weeklyUsedCny, tier.quotaWeeklyCny);
      lines.push(`\u6BCF\u5468\u7A97\u53E3\uFF1A\u5DF2\u7528 ${percent}%\uFF08${cny(tier.weeklyUsedCny)} / ${cny(tier.quotaWeeklyCny)}\uFF09${resetIn(tier.weeklyWindowEnd, now) ? ` \xB7 ${resetIn(tier.weeklyWindowEnd, now)}` : ""}`);
    }
    if (tier.monthlyEnabled) {
      const percent = usedPercent(tier.monthlyUsedCny, tier.quotaMonthlyCny);
      lines.push(`\u6BCF\u6708\u7A97\u53E3\uFF1A\u5DF2\u7528 ${percent}%\uFF08${cny(tier.monthlyUsedCny)} / ${cny(tier.quotaMonthlyCny)}\uFF09${resetIn(tier.quotaWindowEnd, now) ? ` \xB7 ${resetIn(tier.quotaWindowEnd, now)}` : ""}`);
    }
    if (tier.fiveHourEnabled) lines.push(`5 \u5C0F\u65F6\u5269\u4F59\uFF1A${cny(tier.quota5hCny)}\uFF08\u6ED1\u52A8\u7A97\u53E3\uFF09`);
    if (tier.expiresAt) lines.push(`\u6863\u4F4D\u5230\u671F\uFF1A${expiryText(tier.expiresAt)}`);
  }
  if (usage.availableBalance !== void 0 || usage.balance !== void 0 || usage.rewardBalance !== void 0) {
    lines.push(`\u6309\u91CF\u4F59\u989D\uFF1A${cny(usage.availableBalance ?? (usage.balance ?? 0) + (usage.rewardBalance ?? 0))}\uFF08\u94B1\u5305 ${cny(usage.balance)} \xB7 \u8FD4\u5229 ${cny(usage.rewardBalance)}\uFF09`);
  }
  if (usage.keyQuota) lines.push(`Key \u989D\u5EA6\uFF1A${cny(usage.keyQuota.used)} / ${cny(usage.keyQuota.limit)}`);
  if (usage.todayCostCny !== void 0 || usage.totalCostCny !== void 0) {
    lines.push(`\u4ECA\u65E5\u6D88\u8D39\uFF1A${cny(usage.todayCostCny)} \xB7 \u7D2F\u8BA1\uFF1A${cny(usage.totalCostCny)}`);
  }
  return lines;
}
function formatLoginChallenge(challenge) {
  return [
    "\u9700\u8981\u767B\u5F55 GoofToken\u3002",
    `\u6253\u5F00\u6388\u6743\u9875\uFF1A${challenge.authorizationUrl}`,
    `\u786E\u8BA4\u4EE3\u7801\uFF1A${challenge.userCode}`,
    "\u5728\u6D4F\u89C8\u5668\u4E2D\u786E\u8BA4\u540E\uFF0C\u672C\u6B21\u767B\u5F55\u4F1A\u81EA\u52A8\u5B8C\u6210\u3002"
  ];
}
function formatStatus(status) {
  const lines = [];
  lines.push(status.loggedIn ? "GoofToken\uFF1A\u5DF2\u767B\u5F55" : "GoofToken\uFF1A\u672A\u767B\u5F55");
  lines.push(...formatAccount(status.account));
  if (status.credential) {
    lines.push(`\u7F51\u5173\uFF1A${status.credential.gatewayBaseUrl}`);
    if (!status.account?.keyName) {
      lines.push(`Key\uFF1A${status.credential.keyName || "\u5DF2\u4FDD\u5B58"}\uFF08${status.credential.source === "manual" ? "\u624B\u52A8" : "\u81EA\u52A8\u7B7E\u53D1"}\uFF09`);
    }
  }
  if (status.selection) {
    lines.push(`\u5DF2\u9009\u6A21\u578B\uFF1A${status.selection.ids.length} \u4E2A\uFF0C\u9ED8\u8BA4 ${status.selection.defaultModel}`);
  }
  if (status.loginPending) {
    lines.push(`\u767B\u5F55\u5F85\u786E\u8BA4\uFF0C\u8FC7\u671F\u65F6\u95F4\uFF1A${new Date(status.loginExpiresAt).toLocaleString()}`);
  }
  if (status.statePath) lines.push(`\u72B6\u6001\u6587\u4EF6\uFF1A${status.statePath}`);
  return lines;
}
function formatModelCatalog(models, selection) {
  const selected = new Set(selection?.ids ?? []);
  const lines = [];
  for (const group of groupModels(models)) {
    lines.push(modelOptionLabel(group));
    for (const grade of group.grades) {
      const id = group.ids.get(grade);
      if (!id) continue;
      const suffix = group.suffixes.get(grade) ?? "";
      const label = suffix ? `\u6863\u4F4D ${grade}\uFF08${suffix}\uFF09` : grade === 0 ? "\u9ED8\u8BA4" : `\u6863\u4F4D ${grade}`;
      lines.push(`  ${selected.has(id) ? "\u2713" : " "} ${label.padEnd(16)} ${id}`);
    }
  }
  return lines;
}
function formatSearchResults(response) {
  if (response.results.length === 0) return `\u672A\u627E\u5230\u300C${response.query}\u300D\u7684\u7F51\u9875\u7ED3\u679C\u3002`;
  const lines = [`GoofToken \u641C\u7D22\uFF1A${response.query}`];
  response.results.forEach((result, index) => {
    lines.push(`${index + 1}. ${result.title}`);
    lines.push(`   ${result.url}`);
    if (result.snippet) lines.push(`   ${result.snippet}`);
    if (result.pageAge) lines.push(`   ${result.pageAge}`);
  });
  lines.push(`\uFF08\u6A21\u578B\uFF1A${GOOFTOKEN_SEARCH_MODEL}\uFF09`);
  return lines.join("\n");
}
var init_format = __esm({
  "../gooftoken-harness-core/src/format.ts"() {
    "use strict";
    init_constants();
    init_models();
  }
});

// ../gooftoken-harness-core/src/mcp.ts
import { createInterface } from "node:readline";
function textContent(text) {
  return { content: [{ type: "text", text }] };
}
function toolError(text) {
  return { content: [{ type: "text", text }], isError: true };
}
function asArgs(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? value : {};
}
function numberArg(args, key, fallback) {
  const value = args[key];
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}
function stringArg(args, key) {
  const value = args[key];
  return typeof value === "string" ? value : "";
}
function boolArg(args, key) {
  return args[key] === true;
}
function createTools(service) {
  return [
    {
      name: "gooftoken_status",
      description: "\u67E5\u770B GoofToken \u767B\u5F55\u72B6\u6001\u3001\u8D26\u53F7\u3001\u5DF2\u4FDD\u5B58 Key \u4E0E\u5DF2\u9009\u6A21\u578B\u3002",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      async handler() {
        return formatStatus(await service.status()).join("\n");
      }
    },
    {
      name: "gooftoken_login",
      description: "\u5F00\u59CB GoofToken \u8BBE\u5907\u6388\u6743\u767B\u5F55\uFF0C\u8FD4\u56DE\u6388\u6743\u94FE\u63A5\u4E0E\u9A8C\u8BC1\u7801\u3002\u7528\u6237\u786E\u8BA4\u540E\u8C03\u7528 gooftoken_login_check\u3002",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      async handler() {
        const challenge = await service.beginLogin();
        return formatLoginChallenge(challenge).join("\n");
      }
    },
    {
      name: "gooftoken_login_check",
      description: "\u68C0\u67E5\u8BBE\u5907\u6388\u6743\u662F\u5426\u5B8C\u6210\uFF1B\u6210\u529F\u540E\u81EA\u52A8\u83B7\u53D6 AI API Key\u3002",
      inputSchema: {
        type: "object",
        properties: {
          wait_seconds: { type: "number", description: "\u6700\u591A\u7B49\u5F85\u79D2\u6570\uFF0C\u9ED8\u8BA4 0\uFF0C\u6700\u5927 60" }
        },
        additionalProperties: false
      },
      async handler(args) {
        const waitMs = Math.min(Math.max(numberArg(args, "wait_seconds", 0), 0), 60) * 1e3;
        const deadline = Date.now() + waitMs;
        let last = await service.pollLogin();
        while (last.status === "pending" && Date.now() < deadline) {
          await new Promise((resolve) => setTimeout(resolve, Math.min(last.status === "pending" ? last.challenge.intervalMs : 1e3, Math.max(deadline - Date.now(), 0))));
          last = await service.pollLogin();
        }
        if (last.status === "authorized") {
          const credentials = await service.ensureCredentials();
          const status = await service.status();
          return [
            "GoofToken \u767B\u5F55\u6210\u529F\u3002",
            `Key \u6765\u6E90\uFF1A${credentials.source === "auto" ? "\u81EA\u52A8\u7B7E\u53D1" : "\u624B\u52A8"}`,
            ...formatStatus(status)
          ].join("\n");
        }
        if (last.status === "pending") {
          return `\u7B49\u5F85\u7528\u6237\u5728\u6D4F\u89C8\u5668\u4E2D\u786E\u8BA4\u3002\u6388\u6743\u9875\uFF1A${last.challenge.authorizationUrl}
\u9A8C\u8BC1\u7801\uFF1A${last.challenge.userCode}`;
        }
        return `\u767B\u5F55\u672A\u5B8C\u6210\uFF1A${last.message}`;
      }
    },
    {
      name: "gooftoken_usage",
      description: "\u67E5\u8BE2 GoofToken \u8BA2\u9605\u989D\u5EA6\u30015 \u5C0F\u65F6\u5269\u4F59\u3001\u5468/\u6708\u7A97\u53E3\u4E0E\u6309\u91CF\u4F59\u989D\u3002",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      async handler() {
        return formatUsage(await service.usage()).join("\n");
      }
    },
    {
      name: "gooftoken_models",
      description: "\u5217\u51FA GoofToken \u53EF\u8C03\u7528\u6A21\u578B\u4E0E\u6863\u4F4D\uFF1B\u8C03\u7528 ID \u53EF\u76F4\u63A5\u7528\u4E8E harness \u7684\u6A21\u578B\u914D\u7F6E\u3002",
      inputSchema: {
        type: "object",
        properties: {
          selected_only: { type: "boolean", description: "\u53EA\u8FD4\u56DE\u5F53\u524D\u5DF2\u9009\u6A21\u578B" }
        },
        additionalProperties: false
      },
      async handler(args) {
        const [catalog, state] = await Promise.all([service.models(), service.getState()]);
        const models = boolArg(args, "selected_only") && state.selection ? catalog.filter((model) => state.selection.ids.includes(model.id)) : catalog;
        return formatModelCatalog(models, state.selection).join("\n");
      }
    },
    {
      name: "gooftoken_web_search",
      description: "\u4F7F\u7528 GoofToken \u7684 gt-search \u641C\u7D22\u7F51\u9875\uFF0C\u8FD4\u56DE\u6807\u9898\u3001\u94FE\u63A5\u4E0E\u6458\u8981\u3002",
      inputSchema: {
        type: "object",
        properties: {
          query: { type: "string", description: "\u641C\u7D22\u5173\u952E\u8BCD" },
          limit: { type: "number", description: "\u7ED3\u679C\u6761\u6570\uFF0C\u9ED8\u8BA4 5\uFF0C\u6700\u5927 20" }
        },
        required: ["query"],
        additionalProperties: false
      },
      async handler(args) {
        const query = stringArg(args, "query");
        if (!query.trim()) throw new Error("query \u4E0D\u80FD\u4E3A\u7A7A");
        return formatSearchResults(await service.search(query, numberArg(args, "limit", 5)));
      }
    },
    {
      name: "gooftoken_logout",
      description: "\u9000\u51FA GoofToken \u5E76\u6E05\u7406\u672C\u673A\u51ED\u636E\u3002",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      async handler() {
        await service.logout();
        return "\u5DF2\u9000\u51FA GoofToken \u5E76\u6E05\u7406\u672C\u673A\u51ED\u636E\u3002";
      }
    }
  ];
}
function writeMessage(output, message) {
  output.write(`${JSON.stringify(message)}
`);
}
async function runMcpServer(options) {
  const input = options.input ?? process.stdin;
  const output = options.output ?? process.stdout;
  const tools = createTools(options.service);
  const toolMap = new Map(tools.map((tool) => [tool.name, tool]));
  const lines = createInterface({ input, crlfDelay: Infinity });
  const handle = async (request) => {
    const id = request.id ?? null;
    const method = request.method ?? "";
    if (method === "notifications/initialized" || method === "notifications/cancelled") return;
    if (typeof request.id === "undefined" && method.startsWith("notifications/")) return;
    if (method === "initialize") {
      const requested = request.params?.protocolVersion;
      const protocolVersion = typeof requested === "string" ? requested : "2025-06-18";
      writeMessage(output, {
        jsonrpc: "2.0",
        id,
        result: {
          protocolVersion,
          capabilities: { tools: {} },
          serverInfo: { name: options.name, version: options.version }
        }
      });
      return;
    }
    if (method === "ping") {
      writeMessage(output, { jsonrpc: "2.0", id, result: {} });
      return;
    }
    if (method === "tools/list") {
      writeMessage(output, {
        jsonrpc: "2.0",
        id,
        result: {
          tools: tools.map((tool) => ({
            name: tool.name,
            description: tool.description,
            inputSchema: tool.inputSchema
          }))
        }
      });
      return;
    }
    if (method === "tools/call") {
      const toolName = typeof request.params?.name === "string" ? request.params.name : "";
      const tool = toolMap.get(toolName);
      if (!tool) {
        writeMessage(output, { jsonrpc: "2.0", id, error: { code: -32602, message: `\u672A\u77E5\u5DE5\u5177\uFF1A${toolName}` } });
        return;
      }
      try {
        const text = await tool.handler(asArgs(request.params?.arguments));
        writeMessage(output, { jsonrpc: "2.0", id, result: textContent(text) });
      } catch (error) {
        writeMessage(output, { jsonrpc: "2.0", id, result: toolError(messageOf(error)) });
      }
      return;
    }
    writeMessage(output, { jsonrpc: "2.0", id, error: { code: -32601, message: `\u4E0D\u652F\u6301\u7684\u65B9\u6CD5\uFF1A${method}` } });
  };
  for await (const line of lines) {
    const text = line.trim();
    if (!text) continue;
    let request;
    try {
      const parsed = JSON.parse(text);
      if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) continue;
      request = parsed;
    } catch {
      writeMessage(output, { jsonrpc: "2.0", id: null, error: { code: -32700, message: "JSON \u89E3\u6790\u5931\u8D25" } });
      continue;
    }
    await handle(request).catch((error) => {
      if (typeof request.id !== "undefined") {
        writeMessage(output, { jsonrpc: "2.0", id: request.id, error: { code: -32603, message: messageOf(error) } });
      }
    });
  }
}
var init_mcp = __esm({
  "../gooftoken-harness-core/src/mcp.ts"() {
    "use strict";
    init_errors();
    init_format();
  }
});

// src/cli-main.ts
import { fileURLToPath } from "node:url";

// ../gooftoken-harness-core/src/cli.ts
init_errors();
init_format();
init_models();
import { spawn } from "node:child_process";
import { readFile as readFile2 } from "node:fs/promises";

// ../gooftoken-harness-core/src/account.ts
init_constants();
function isDict2(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function readString2(value) {
  return typeof value === "string" && value.trim() ? value.trim() : void 0;
}
async function fetchUserInfo(grant, options = {}) {
  const fetchImpl = options.fetch ?? globalThis.fetch;
  const response = await fetchImpl(`${grant.issuer.replace(/\/+$/, "")}${USERINFO_PATH}`, {
    headers: { authorization: `Bearer ${grant.accessToken}`, accept: "application/json" },
    signal: AbortSignal.timeout(options.timeoutMs ?? 1e4)
  });
  if (!response.ok) throw new Error(`GoofToken userinfo \u8FD4\u56DE HTTP ${response.status}`);
  const payload = await response.json();
  if (!isDict2(payload)) throw new Error("GoofToken userinfo \u8FD4\u56DE\u4E86\u65E0\u6CD5\u8BC6\u522B\u7684\u7ED3\u679C");
  return {
    sub: readString2(payload.sub),
    email: readString2(payload.email),
    name: readString2(payload.name),
    preferredUsername: readString2(payload.preferred_username),
    picture: readString2(payload.picture)
  };
}

// ../gooftoken-harness-core/src/config.ts
init_constants();
init_errors();
function nonEmpty(value) {
  const text = value?.trim();
  return text ? text : void 0;
}
function isLoopbackHostname(host) {
  const value = host.toLowerCase().replace(/^\[|\]$/g, "");
  return value === "localhost" || value === "::1" || value === "0:0:0:0:0:0:0:1" || /^127(?:\.\d{1,3}){3}$/.test(value);
}
function readUrl(raw, code) {
  const text = nonEmpty(raw);
  if (!text) return code === "issuerUrl" ? GOOFTOKEN_ISSUER : GOOFTOKEN_GATEWAY;
  let url;
  try {
    url = new URL(text);
  } catch {
    throw new GoofTokenError("CONFIG_INVALID", `${code} \u5FC5\u987B\u662F\u7EDD\u5BF9 URL`);
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new GoofTokenError("CONFIG_INVALID", `${code} \u5FC5\u987B\u4F7F\u7528 http \u6216 https`);
  }
  if (url.protocol === "http:" && !isLoopbackHostname(url.hostname)) {
    throw new GoofTokenError("CONFIG_INVALID", `${code} \u53EA\u6709 loopback \u53EF\u4EE5\u4F7F\u7528 http`);
  }
  return text.replace(/\/+$/, "");
}
function resolveConfig(overrides = {}) {
  const issuerUrl = readUrl(
    overrides.issuerUrl ?? process.env.GOOFTOKEN_ISSUER,
    "issuerUrl"
  );
  const gatewayUrl = readUrl(
    overrides.gatewayUrl ?? process.env.GOOFTOKEN_GATEWAY,
    "gatewayUrl"
  );
  const clientId = nonEmpty(overrides.clientId) ?? nonEmpty(process.env.GOOFTOKEN_CLIENT_ID) ?? clientIdForHarness(nonEmpty(overrides.harness) ?? "dsh");
  const scopes = (overrides.scopes ?? DEFAULT_SCOPES).map((scope) => scope.trim()).filter(Boolean);
  if (scopes.length === 0) throw new GoofTokenError("CONFIG_INVALID", "scopes \u4E0D\u80FD\u4E3A\u7A7A");
  const requestTimeoutMs = overrides.requestTimeoutMs ?? DEFAULT_REQUEST_TIMEOUT_MS;
  if (!Number.isFinite(requestTimeoutMs) || requestTimeoutMs <= 0) {
    throw new GoofTokenError("CONFIG_INVALID", "requestTimeoutMs \u5FC5\u987B\u4E3A\u6B63\u6570");
  }
  return { issuerUrl, gatewayUrl, clientId, scopes: [...scopes], requestTimeoutMs };
}
function stateRoot() {
  const base = process.env.GOOFTOKEN_HOME?.trim();
  if (base) return base;
  const home = process.env.HOME?.trim() || process.env.USERPROFILE?.trim();
  return home ? `${home.replace(/[\\/]+$/, "")}/.gooftoken` : ".gooftoken";
}
function defaultStatePath(harness) {
  const explicit = process.env.GOOFTOKEN_STATE?.trim();
  if (explicit) return explicit;
  return `${stateRoot()}/${harness}/state.json`;
}

// ../gooftoken-harness-core/src/service.ts
init_errors();
init_models();

// ../gooftoken-harness-core/src/oidc.ts
init_constants();
init_errors();
function formPost(endpoint, form, fetchImpl, timeoutMs) {
  return (async () => {
    let response;
    try {
      response = await fetchImpl(endpoint, {
        method: "POST",
        headers: { accept: "application/json", "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams(form).toString(),
        signal: AbortSignal.timeout(timeoutMs)
      });
    } catch (error) {
      const code = error?.name === "TimeoutError" || error?.name === "AbortError" ? "OIDC_TIMEOUT" : "OIDC_NETWORK";
      throw new GoofTokenError(code, `OIDC \u8BF7\u6C42\u5931\u8D25\uFF1A${messageOf(error)}`, { cause: error });
    }
    let text;
    try {
      text = await response.text();
    } catch (error) {
      const code = error?.name === "TimeoutError" || error?.name === "AbortError" ? "OIDC_TIMEOUT" : "OIDC_NETWORK";
      throw new GoofTokenError(code, `OIDC \u54CD\u5E94\u8BFB\u53D6\u5931\u8D25\uFF1A${messageOf(error)}`, { cause: error });
    }
    let payload;
    try {
      payload = text ? JSON.parse(text) : void 0;
    } catch {
      payload = void 0;
    }
    return { response, payload };
  })();
}
function isDict3(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function readString3(value) {
  return typeof value === "string" && value.length > 0 ? value : void 0;
}
function readPositiveInt2(value, fallback) {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? Math.floor(value) : fallback;
}
function oauthError(payload) {
  if (!isDict3(payload)) return {};
  return { error: readString3(payload.error), description: readString3(payload.error_description) };
}
function isTransientOidcFailure(error) {
  if (!(error instanceof GoofTokenError)) return false;
  if (error.code === "OIDC_NETWORK" || error.code === "OIDC_TIMEOUT") return true;
  if (error.code !== "OIDC_FAILED") return false;
  if (error.oauthError === "temporarily_unavailable") return true;
  return error.status === void 0 || error.status >= 500 || error.status === 429;
}
async function requestToken(options) {
  const { response, payload } = await formPost(options.endpoint, options.form, options.fetchImpl, options.timeoutMs);
  if (!response.ok) {
    const { error, description } = oauthError(payload);
    const detail = [error, description].filter(Boolean).join(": ");
    throw new GoofTokenError("OIDC_FAILED", `OIDC token \u7AEF\u70B9\u62D2\u7EDD\u8BF7\u6C42\uFF08HTTP ${response.status}${detail ? `\uFF0C${detail}` : ""}\uFF09`, {
      status: response.status,
      oauthError: error
    });
  }
  if (!isDict3(payload)) throw new GoofTokenError("OIDC_FAILED", "OIDC token \u7AEF\u70B9\u8FD4\u56DE\u4E86\u975E\u5BF9\u8C61");
  const accessToken = readString3(payload.access_token);
  if (!accessToken) throw new GoofTokenError("OIDC_FAILED", "OIDC token \u54CD\u5E94\u7F3A\u5C11 access_token");
  const tokenType = readString3(payload.token_type) ?? "Bearer";
  if (tokenType.toLowerCase() !== "bearer") {
    throw new GoofTokenError("OIDC_FAILED", `\u4E0D\u652F\u6301\u7684 OIDC token_type\uFF1A${tokenType}`);
  }
  return {
    accessToken,
    refreshToken: readString3(payload.refresh_token),
    expiresIn: readPositiveInt2(payload.expires_in, 3600),
    tokenType
  };
}
function createOidcClient(deps) {
  const fetchImpl = deps.fetch ?? globalThis.fetch;
  const now = deps.now ?? Date.now;
  const base = deps.config.issuerUrl.replace(/\/+$/, "");
  const deviceEndpoint = `${base}${DEVICE_AUTHORIZATION_PATH}`;
  const tokenEndpoint = `${base}${TOKEN_PATH}`;
  const revokeEndpoint = `${base}${REVOKE_PATH}`;
  const timeoutMs = deps.config.requestTimeoutMs;
  const makeGrant = (tokens, previous) => ({
    issuer: deps.config.issuerUrl,
    clientId: deps.config.clientId,
    accessToken: tokens.accessToken,
    refreshToken: tokens.refreshToken ?? previous?.refreshToken ?? "",
    expiresAt: now() + tokens.expiresIn * 1e3
  });
  return {
    async start() {
      const { response, payload } = await formPost(deviceEndpoint, {
        client_id: deps.config.clientId,
        scope: deps.config.scopes.join(" ")
      }, fetchImpl, timeoutMs);
      if (!response.ok) {
        const { error, description } = oauthError(payload);
        const detail = [error, description].filter(Boolean).join(": ");
        throw new GoofTokenError("OIDC_FAILED", `OIDC \u8BBE\u5907\u6388\u6743\u5931\u8D25\uFF08HTTP ${response.status}${detail ? `\uFF0C${detail}` : ""}\uFF09`, {
          status: response.status,
          oauthError: error
        });
      }
      if (!isDict3(payload)) throw new GoofTokenError("OIDC_FAILED", "OIDC \u8BBE\u5907\u6388\u6743\u8FD4\u56DE\u4E86\u975E\u5BF9\u8C61", { status: response.status });
      const deviceCode = readString3(payload.device_code);
      const userCode = readString3(payload.user_code);
      const verificationUri = readString3(payload.verification_uri);
      if (!deviceCode || !userCode || !verificationUri) {
        throw new GoofTokenError("OIDC_FAILED", "OIDC \u8BBE\u5907\u6388\u6743\u7F3A\u5C11 device_code\u3001user_code \u6216 verification_uri", { status: response.status });
      }
      return {
        deviceCode,
        userCode,
        verificationUri,
        verificationUriComplete: readString3(payload.verification_uri_complete) ?? verificationUri,
        expiresIn: readPositiveInt2(payload.expires_in, DEFAULT_EXPIRES_IN_SECONDS),
        interval: readPositiveInt2(payload.interval, DEFAULT_INTERVAL_SECONDS)
      };
    },
    async poll(device, intervalMs) {
      void intervalMs;
      return requestToken({
        endpoint: tokenEndpoint,
        fetchImpl,
        timeoutMs,
        form: {
          grant_type: "urn:ietf:params:oauth:grant-type:device_code",
          device_code: device.deviceCode,
          client_id: deps.config.clientId
        }
      });
    },
    async refresh(grant) {
      if (!grant.refreshToken) return null;
      let tokens;
      try {
        tokens = await requestToken({
          endpoint: tokenEndpoint,
          fetchImpl,
          timeoutMs,
          form: {
            grant_type: "refresh_token",
            refresh_token: grant.refreshToken,
            client_id: deps.config.clientId
          }
        });
      } catch (error) {
        if (error instanceof GoofTokenError && error.code === "OIDC_FAILED") {
          if (isTransientOidcFailure(error)) throw error;
          if (error.oauthError === "invalid_grant" || error.oauthError === "invalid_client" || error.status === 400) return null;
          throw error;
        }
        throw error;
      }
      return makeGrant(tokens, grant);
    },
    async revoke(grant) {
      const token = grant.refreshToken || grant.accessToken;
      if (!token) return;
      try {
        await fetchImpl(revokeEndpoint, {
          method: "POST",
          headers: { accept: "application/json", "content-type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({
            token,
            token_type_hint: grant.refreshToken ? "refresh_token" : "access_token"
          }).toString(),
          signal: AbortSignal.timeout(timeoutMs)
        });
      } catch {
      }
    }
  };
}

// ../gooftoken-harness-core/src/provision.ts
init_constants();
init_errors();
function isDict4(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function readString4(value) {
  return typeof value === "string" && value.trim() ? value.trim() : void 0;
}
function readNumber2(value) {
  return typeof value === "number" && Number.isFinite(value) ? value : void 0;
}
function readBoolean(value) {
  return typeof value === "boolean" ? value : void 0;
}
function messageOfPayload(payload, fallback) {
  if (!isDict4(payload)) return fallback;
  return readString4(payload.message) ?? readString4(payload.error) ?? fallback;
}
function sleep(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
async function provisionAccount(grant, deps = {}) {
  const fetchImpl = deps.fetch ?? globalThis.fetch;
  const timeoutMs = deps.timeoutMs ?? 15e3;
  const wait = deps.sleep ?? sleep;
  const endpoint = `${grant.issuer.replace(/\/+$/, "")}${PROVISION_PATH}`;
  let response;
  let text = "";
  let lastError;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      response = await fetchImpl(endpoint, {
        method: "POST",
        headers: {
          authorization: `Bearer ${grant.accessToken}`,
          accept: "application/json",
          "content-type": "application/json"
        },
        body: "{}",
        signal: AbortSignal.timeout(timeoutMs)
      });
      text = await response.text();
      break;
    } catch (error) {
      lastError = error;
      if (attempt >= 2) break;
      await wait(attempt === 0 ? 300 : 1e3);
    }
  }
  if (!response) {
    throw new GoofTokenError("PROVISION_FAILED", `\u65E0\u6CD5\u8FDE\u63A5 GoofToken \u8D26\u53F7\u670D\u52A1\uFF1A${messageOf(lastError)}`, { cause: lastError });
  }
  let payload;
  try {
    payload = text ? JSON.parse(text) : void 0;
  } catch {
    payload = void 0;
  }
  if (response.status === 404) {
    throw new GoofTokenError("PROVISION_UNAVAILABLE", "\u5F53\u524D GoofToken \u670D\u52A1\u7AEF\u672A\u542F\u7528\u4E00\u952E\u914D\u7F6E\u63A5\u53E3\uFF0C\u8BF7\u6539\u7528\u300C\u624B\u52A8 Key\u300D\u3002", { status: 404 });
  }
  if (response.status === 401) {
    throw new GoofTokenError("PROVISION_UNAUTHORIZED", "\u767B\u5F55\u5DF2\u5931\u6548\uFF0C\u8BF7\u91CD\u65B0\u767B\u5F55 GoofToken\u3002", { status: 401 });
  }
  if (response.status === 429) {
    throw new GoofTokenError("PROVISION_FAILED", "\u4E00\u952E\u914D\u7F6E\u8BF7\u6C42\u8FC7\u4E8E\u9891\u7E41\uFF0C\u8BF7\u7A0D\u540E\u518D\u8BD5\u3002", { status: 429 });
  }
  if (!response.ok) {
    throw new GoofTokenError("PROVISION_FAILED", messageOfPayload(payload, `GoofToken \u8D26\u53F7\u670D\u52A1\u8FD4\u56DE HTTP ${response.status}`), {
      status: response.status
    });
  }
  if (!isDict4(payload) || readNumber2(payload.code) !== 0 || !isDict4(payload.data)) {
    throw new GoofTokenError("PROVISION_MALFORMED", messageOfPayload(payload, "GoofToken \u8D26\u53F7\u670D\u52A1\u8FD4\u56DE\u4E86\u65E0\u6CD5\u8BC6\u522B\u7684\u7ED3\u679C\u3002"));
  }
  const data = payload.data;
  const account = isDict4(data.account) ? data.account : {};
  const gateway = isDict4(data.gateway) ? data.gateway : {};
  const search = isDict4(data.search) ? data.search : {};
  const apiKey = isDict4(data.api_key) ? data.api_key : {};
  const value = readString4(apiKey.value);
  const gatewayBaseUrl = readString4(gateway.base_url);
  if (!value || !gatewayBaseUrl) {
    throw new GoofTokenError("PROVISION_MALFORMED", "GoofToken \u8D26\u53F7\u670D\u52A1\u6CA1\u6709\u8FD4\u56DE AI API Key \u6216\u7F51\u5173\u5730\u5740\u3002");
  }
  return {
    account: {
      userId: readNumber2(account.user_id) ?? 0,
      email: readString4(account.email) ?? "",
      name: readString4(account.name) ?? "",
      tierCode: readString4(account.tier_code) ?? "",
      tierName: readString4(account.tier_name) ?? ""
    },
    gatewayBaseUrl: gatewayBaseUrl.replace(/\/+$/, ""),
    searchBaseUrl: (readString4(search.base_url) ?? `${gatewayBaseUrl.replace(/\/+$/, "")}/v1`).replace(/\/+$/, ""),
    apiKey: {
      id: readNumber2(apiKey.id) ?? 0,
      name: readString4(apiKey.name) ?? (grant.clientId || GOOFTOKEN_API_KEY_NAME),
      value,
      reused: readBoolean(apiKey.reused) ?? false
    }
  };
}

// ../gooftoken-harness-core/src/search.ts
init_constants();
init_errors();
function isDict5(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function readString5(value) {
  return typeof value === "string" && value.trim() ? value.trim() : void 0;
}
async function searchWeb(gatewayBaseUrl, apiKey, query, options = {}) {
  const text = query.trim();
  if (!text) throw new GoofTokenError("SEARCH_FAILED", "\u641C\u7D22\u5173\u952E\u8BCD\u4E0D\u80FD\u4E3A\u7A7A\u3002");
  const limit = Math.min(Math.max(Math.trunc(options.limit ?? 5), 1), 20);
  const fetchImpl = options.fetch ?? globalThis.fetch;
  const url = `${gatewayBaseUrl.replace(/\/+$/, "")}/v1/messages`;
  let response;
  try {
    response = await fetchImpl(url, {
      method: "POST",
      headers: {
        authorization: `Bearer ${apiKey}`,
        "content-type": "application/json",
        "anthropic-version": "2023-06-01",
        accept: "application/json"
      },
      body: JSON.stringify({
        model: GOOFTOKEN_SEARCH_MODEL,
        max_tokens: 4096,
        messages: [{
          role: "user",
          content: [{ type: "text", text: `Perform a web search for the query: ${text}` }]
        }],
        tools: [{ type: "web_search_20250305", name: "web_search", max_uses: limit }],
        thinking: { type: "disabled" }
      }),
      signal: AbortSignal.timeout(options.timeoutMs ?? 3e4)
    });
  } catch (error) {
    throw new GoofTokenError("SEARCH_FAILED", `GoofToken \u7F51\u9875\u641C\u7D22\u5931\u8D25\uFF1A${messageOf(error)}`, { cause: error });
  }
  let payload;
  try {
    payload = await response.json();
  } catch {
    payload = void 0;
  }
  if (!response.ok) {
    const message = isDict5(payload) && isDict5(payload.error) ? readString5(payload.error.message) : void 0;
    throw new GoofTokenError("SEARCH_FAILED", message ?? `GoofToken \u7F51\u9875\u641C\u7D22\u5931\u8D25\uFF08HTTP ${response.status}\uFF09\u3002`, {
      status: response.status
    });
  }
  if (!isDict5(payload) || !Array.isArray(payload.content)) {
    throw new GoofTokenError("SEARCH_FAILED", "GoofToken \u7F51\u9875\u641C\u7D22\u8FD4\u56DE\u4E86\u65E0\u6CD5\u8BC6\u522B\u7684\u7ED3\u679C\u3002");
  }
  const results = [];
  for (const block of payload.content) {
    if (!isDict5(block) || block.type !== "web_search_tool_result") continue;
    const content = block.content;
    if (!Array.isArray(content)) continue;
    for (const item of content) {
      if (!isDict5(item) || item.type !== "web_search_result") continue;
      const url2 = readString5(item.url);
      const title = readString5(item.title);
      if (!url2 || !title) continue;
      results.push({
        title,
        url: url2,
        snippet: readString5(item.snippet) ?? "",
        pageAge: readString5(item.page_age)
      });
    }
  }
  return { query: text, results, observedAt: Date.now() };
}

// ../gooftoken-harness-core/src/state.ts
init_errors();
import { chmod, mkdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
function isDict6(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function readString6(value, field) {
  if (typeof value !== "string") throw new GoofTokenError("STATE_CORRUPT", `\u72B6\u6001\u5B57\u6BB5 ${field} \u5FC5\u987B\u662F\u5B57\u7B26\u4E32`);
  return value;
}
function optionalString(value, field) {
  if (value === void 0 || value === null) return void 0;
  return readString6(value, field);
}
function optionalNumber(value, field) {
  if (value === void 0 || value === null) return void 0;
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new GoofTokenError("STATE_CORRUPT", `\u72B6\u6001\u5B57\u6BB5 ${field} \u5FC5\u987B\u662F\u6709\u9650\u6570\u5B57`);
  }
  return value;
}
function parseGrant(value) {
  if (value === void 0 || value === null) return void 0;
  if (!isDict6(value)) throw new GoofTokenError("STATE_CORRUPT", "grant \u5FC5\u987B\u662F\u5BF9\u8C61");
  return {
    issuer: readString6(value.issuer, "grant.issuer"),
    clientId: readString6(value.clientId, "grant.clientId"),
    accessToken: readString6(value.accessToken, "grant.accessToken"),
    refreshToken: readString6(value.refreshToken, "grant.refreshToken"),
    expiresAt: optionalNumber(value.expiresAt, "grant.expiresAt") ?? 0
  };
}
function parsePending(value) {
  if (value === void 0 || value === null) return void 0;
  if (!isDict6(value)) throw new GoofTokenError("STATE_CORRUPT", "pendingLogin \u5FC5\u987B\u662F\u5BF9\u8C61");
  return {
    deviceCode: readString6(value.deviceCode, "pendingLogin.deviceCode"),
    userCode: readString6(value.userCode, "pendingLogin.userCode"),
    authorizationUrl: readString6(value.authorizationUrl, "pendingLogin.authorizationUrl"),
    expiresAt: optionalNumber(value.expiresAt, "pendingLogin.expiresAt") ?? 0,
    intervalMs: optionalNumber(value.intervalMs, "pendingLogin.intervalMs") ?? 5e3,
    startedAt: optionalNumber(value.startedAt, "pendingLogin.startedAt") ?? Date.now()
  };
}
function parseAccount(value) {
  if (value === void 0 || value === null) return void 0;
  if (!isDict6(value)) throw new GoofTokenError("STATE_CORRUPT", "account \u5FC5\u987B\u662F\u5BF9\u8C61");
  const source = optionalString(value.keySource, "account.keySource");
  if (source !== void 0 && source !== "auto" && source !== "manual") {
    throw new GoofTokenError("STATE_CORRUPT", "account.keySource \u5FC5\u987B\u662F auto \u6216 manual");
  }
  return {
    userId: optionalNumber(value.userId, "account.userId"),
    sub: optionalString(value.sub, "account.sub"),
    picture: optionalString(value.picture, "account.picture"),
    email: optionalString(value.email, "account.email"),
    name: optionalString(value.name, "account.name"),
    tierCode: optionalString(value.tierCode, "account.tierCode"),
    tierName: optionalString(value.tierName, "account.tierName"),
    keyId: optionalNumber(value.keyId, "account.keyId"),
    keyName: optionalString(value.keyName, "account.keyName"),
    keySource: source,
    gatewayBaseUrl: optionalString(value.gatewayBaseUrl, "account.gatewayBaseUrl"),
    configuredAt: optionalNumber(value.configuredAt, "account.configuredAt")
  };
}
function parseCredential(value) {
  if (value === void 0 || value === null) return void 0;
  if (!isDict6(value)) throw new GoofTokenError("STATE_CORRUPT", "credential \u5FC5\u987B\u662F\u5BF9\u8C61");
  const source = optionalString(value.source, "credential.source");
  if (source !== "auto" && source !== "manual") {
    throw new GoofTokenError("STATE_CORRUPT", "credential.source \u5FC5\u987B\u662F auto \u6216 manual");
  }
  return {
    source,
    value: readString6(value.value, "credential.value"),
    keyId: optionalNumber(value.keyId, "credential.keyId"),
    keyName: optionalString(value.keyName, "credential.keyName"),
    gatewayBaseUrl: readString6(value.gatewayBaseUrl, "credential.gatewayBaseUrl"),
    configuredAt: optionalNumber(value.configuredAt, "credential.configuredAt") ?? Date.now()
  };
}
function parseSelection(value) {
  if (value === void 0 || value === null) return void 0;
  if (!isDict6(value)) throw new GoofTokenError("STATE_CORRUPT", "selection \u5FC5\u987B\u662F\u5BF9\u8C61");
  const ids = Array.isArray(value.ids) ? value.ids.filter((id) => typeof id === "string" && id.trim().length > 0).map((id) => id.trim()) : [];
  if (ids.length === 0) return void 0;
  return {
    ids: [...new Set(ids)],
    defaultModel: optionalString(value.defaultModel, "selection.defaultModel") ?? ids[0],
    fallback: value.fallback === true
  };
}
function parseState(value) {
  if (value === void 0 || value === null) return { version: 1 };
  if (!isDict6(value)) throw new GoofTokenError("STATE_CORRUPT", "\u72B6\u6001\u6587\u4EF6\u5FC5\u987B\u662F JSON \u5BF9\u8C61");
  return {
    version: 1,
    grant: parseGrant(value.grant),
    pendingLogin: parsePending(value.pendingLogin),
    account: parseAccount(value.account),
    credential: parseCredential(value.credential),
    selection: parseSelection(value.selection)
  };
}
function jsonValue(value) {
  if (Array.isArray(value)) return value.map(jsonValue);
  if (value !== null && typeof value === "object") {
    const out = {};
    for (const [key, nested] of Object.entries(value)) {
      if (nested !== void 0) out[key] = jsonValue(nested);
    }
    return out;
  }
  return value;
}
function createFileStore(path) {
  let writeChain = Promise.resolve();
  const readState = async () => {
    let text;
    try {
      text = await readFile(path, "utf8");
    } catch (error) {
      if (error.code === "ENOENT") return { version: 1 };
      throw new GoofTokenError("STATE_IO", `\u8BFB\u53D6\u72B6\u6001\u6587\u4EF6\u5931\u8D25\uFF1A${path}`, { cause: error });
    }
    try {
      return parseState(text.trim() ? JSON.parse(text) : void 0);
    } catch (error) {
      if (error instanceof GoofTokenError) throw error;
      throw new GoofTokenError("STATE_CORRUPT", `\u72B6\u6001\u6587\u4EF6\u4E0D\u662F\u5408\u6CD5 JSON\uFF1A${path}`, { cause: error });
    }
  };
  const writeState = async (state) => {
    const dir = dirname(path);
    const temp = `${path}.${process.pid}.${Date.now()}.tmp`;
    try {
      const existed = await stat(dir).then(() => true).catch(() => false);
      await mkdir(dir, { recursive: true, mode: 448 });
      if (!existed) await chmod(dir, 448).catch(() => void 0);
      await writeFile(temp, `${JSON.stringify(jsonValue(state), null, 2)}
`, { mode: 384 });
      await rename(temp, path);
      await chmod(path, 384).catch(() => void 0);
    } catch (error) {
      await rm(temp, { force: true }).catch(() => void 0);
      throw new GoofTokenError("STATE_IO", `\u5199\u5165\u72B6\u6001\u6587\u4EF6\u5931\u8D25\uFF1A${path}`, { cause: error });
    }
  };
  return {
    path,
    read: readState,
    write(state) {
      const task = writeChain.then(() => writeState(state));
      writeChain = task.catch(() => void 0);
      return task;
    },
    async clear() {
      await rm(path, { force: true });
    }
  };
}

// ../gooftoken-harness-core/src/service.ts
init_constants();

// ../gooftoken-harness-core/src/usage.ts
function isDict7(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function readString7(value) {
  return typeof value === "string" && value.trim() ? value.trim() : void 0;
}
function readNumber3(value) {
  return typeof value === "number" && Number.isFinite(value) ? value : void 0;
}
function readBoolean2(value) {
  return value === true;
}
function readCny(value) {
  return readNumber3(value) ?? 0;
}
function parseTier(value) {
  if (!isDict7(value)) return void 0;
  return {
    tierCode: readString7(value.tier_code) ?? "",
    tierName: readString7(value.tier_name) ?? "",
    tierRank: readNumber3(value.tier_rank) ?? 0,
    fiveHourEnabled: readBoolean2(value.five_hour_enabled),
    weeklyEnabled: readBoolean2(value.weekly_enabled),
    monthlyEnabled: readBoolean2(value.monthly_enabled),
    quota5hCny: readCny(value.quota_5h_cny),
    quotaWeeklyCny: readCny(value.quota_weekly_cny),
    weeklyUsedCny: readCny(value.weekly_used_cny),
    quotaMonthlyCny: readCny(value.quota_monthly_cny),
    monthlyUsedCny: readCny(value.monthly_used_cny),
    quotaRemainingCny: readCny(value.quota_remaining_cny),
    quotaWindowStart: readString7(value.quota_window_start) ?? "",
    quotaWindowEnd: readString7(value.quota_window_end) ?? "",
    weeklyWindowStart: readString7(value.weekly_window_start) ?? "",
    weeklyWindowEnd: readString7(value.weekly_window_end) ?? "",
    expiresAt: readString7(value.expires_at) ?? ""
  };
}
function parseKeyQuota(value) {
  if (!isDict7(value)) return void 0;
  return {
    limit: readCny(value.limit),
    used: readCny(value.used),
    remaining: readCny(value.remaining),
    unit: readString7(value.unit) ?? "CNY"
  };
}
function costOf(value) {
  if (!isDict7(value)) return void 0;
  return readNumber3(value.actual_cost_cny) ?? readNumber3(value.cost);
}
var GatewayUsageError = class extends Error {
  status;
  constructor(message, status) {
    super(message);
    this.name = "GatewayUsageError";
    this.status = status;
  }
};
async function fetchGatewayUsage(gatewayBaseUrl, apiKey, options = {}) {
  const fetchImpl = options.fetch ?? globalThis.fetch;
  const url = `${gatewayBaseUrl.replace(/\/+$/, "")}/v1/usage`;
  let response;
  try {
    response = await fetchImpl(url, {
      headers: { authorization: `Bearer ${apiKey}`, accept: "application/json" },
      signal: AbortSignal.timeout(options.timeoutMs ?? 1e4)
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new GatewayUsageError(`\u8BFB\u53D6 GoofToken \u989D\u5EA6\u5931\u8D25\uFF1A${message}`);
  }
  if (response.status === 401 || response.status === 403) {
    throw new GatewayUsageError("AI API Key \u65E0\u6CD5\u8BFB\u53D6\u989D\u5EA6\uFF0C\u8BF7\u91CD\u65B0\u767B\u5F55\u6216\u91CD\u65B0\u7B7E\u53D1 Key\u3002", response.status);
  }
  if (!response.ok) throw new GatewayUsageError(`\u8BFB\u53D6 GoofToken \u989D\u5EA6\u5931\u8D25\uFF08HTTP ${response.status}\uFF09\u3002`, response.status);
  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new GatewayUsageError("GoofToken \u989D\u5EA6\u63A5\u53E3\u8FD4\u56DE\u4E86\u65E0\u6CD5\u8BC6\u522B\u7684\u7ED3\u679C\u3002", response.status);
  }
  if (!isDict7(payload)) throw new GatewayUsageError("GoofToken \u989D\u5EA6\u63A5\u53E3\u8FD4\u56DE\u4E86\u65E0\u6CD5\u8BC6\u522B\u7684\u7ED3\u679C\u3002", response.status);
  const usage = isDict7(payload.usage) ? payload.usage : void 0;
  const today = usage ? costOf(usage.today) : void 0;
  const total = usage ? costOf(usage.total) : void 0;
  const balance = readNumber3(payload.balance);
  const available = readNumber3(payload.available_balance) ?? (balance !== void 0 || readNumber3(payload.reward_balance) !== void 0 ? (balance ?? 0) + (readNumber3(payload.reward_balance) ?? 0) : void 0);
  return {
    mode: readString7(payload.mode) ?? "unknown",
    valid: payload.isValid !== false,
    planName: readString7(payload.planName) ?? "",
    unit: readString7(payload.unit) ?? "CNY",
    remaining: readNumber3(payload.remaining),
    balance,
    rewardBalance: readNumber3(payload.reward_balance),
    availableBalance: available,
    tier: parseTier(payload.tier),
    keyQuota: parseKeyQuota(payload.quota),
    todayCostCny: today,
    totalCostCny: total,
    observedAt: Date.now()
  };
}

// ../gooftoken-harness-core/src/types.ts
var silentLogger = {
  debug: () => void 0,
  info: () => void 0,
  warn: () => void 0,
  error: () => void 0
};

// ../gooftoken-harness-core/src/service.ts
var LOGIN_REFRESH_MARGIN_MS = 6e4;
var MAX_TRANSIENT_LOGIN_FAILURES = 8;
function sleepDefault(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
function challengeOf(state) {
  if (!state.pendingLogin) return void 0;
  return {
    authorizationUrl: state.pendingLogin.authorizationUrl,
    userCode: state.pendingLogin.userCode,
    expiresAt: state.pendingLogin.expiresAt,
    intervalMs: state.pendingLogin.intervalMs
  };
}
function loginChallenge(state) {
  const challenge = challengeOf(state);
  if (!challenge) throw new GoofTokenError("LOGIN_PENDING", "\u5F53\u524D\u6CA1\u6709\u7B49\u5F85\u786E\u8BA4\u7684\u767B\u5F55\u3002");
  return challenge;
}
function oauthCodeOf(error) {
  return error?.oauthError;
}
function isTransient(error) {
  return isTransientOidcFailure(error);
}
function mergeAccount(current, incoming) {
  const next = { ...current };
  for (const [key, value] of Object.entries(incoming)) {
    if (value !== void 0 && value !== "") {
      ;
      next[key] = value;
    }
  }
  return next;
}
var GoofTokenService = class {
  harness;
  config;
  store;
  log;
  fetchImpl;
  now;
  sleep;
  oidc;
  modelsCache = null;
  usageCache = null;
  constructor(options) {
    this.harness = options.harness;
    this.config = resolveConfig({ ...options.config, harness: options.harness });
    this.store = options.store ?? createFileStore(options.statePath ?? defaultStatePath(options.harness));
    this.log = options.logger ?? silentLogger;
    this.fetchImpl = options.fetch ?? globalThis.fetch;
    this.now = options.now ?? Date.now;
    this.sleep = options.sleep ?? sleepDefault;
    this.oidc = createOidcClient({ config: this.config, fetch: this.fetchImpl, now: this.now });
  }
  get statePath() {
    return this.store.path;
  }
  async getState() {
    return this.store.read();
  }
  async status() {
    const state = await this.store.read();
    return {
      harness: this.harness,
      loggedIn: Boolean(state.grant),
      loginPending: Boolean(state.pendingLogin && state.pendingLogin.expiresAt > this.now()),
      loginExpiresAt: state.pendingLogin?.expiresAt ?? 0,
      account: state.account,
      credential: state.credential ? {
        source: state.credential.source,
        keyId: state.credential.keyId,
        keyName: state.credential.keyName,
        gatewayBaseUrl: state.credential.gatewayBaseUrl
      } : void 0,
      selection: state.selection,
      statePath: this.store.path
    };
  }
  async beginLogin() {
    const state = await this.store.read();
    if (state.pendingLogin && state.pendingLogin.expiresAt > this.now()) {
      return challengeOf(state);
    }
    const device = await this.startDeviceWithRetry();
    const pending = {
      deviceCode: device.deviceCode,
      userCode: device.userCode,
      authorizationUrl: device.verificationUriComplete,
      expiresAt: this.now() + device.expiresIn * 1e3,
      intervalMs: Math.max(device.interval, 1) * 1e3,
      startedAt: this.now()
    };
    await this.store.write({ ...state, pendingLogin: pending });
    this.log.info(`GoofToken \u8BBE\u5907\u6388\u6743\u9875\uFF1A${pending.authorizationUrl}\uFF08\u9A8C\u8BC1\u7801 ${pending.userCode}\uFF09`);
    return challengeOf({ version: 1, pendingLogin: pending });
  }
  /** One polling attempt; safe to call repeatedly from an agent or status loop. */
  async pollLogin() {
    const state = await this.store.read();
    const pending = state.pendingLogin;
    if (!pending) return { status: "error", code: "LOGIN_PENDING", message: "\u5F53\u524D\u6CA1\u6709\u7B49\u5F85\u786E\u8BA4\u7684\u767B\u5F55\u3002" };
    if (pending.expiresAt <= this.now()) {
      const next2 = { ...state };
      delete next2.pendingLogin;
      await this.store.write(next2);
      return { status: "expired", code: "LOGIN_EXPIRED", message: "\u8BBE\u5907\u6388\u6743\u5DF2\u8FC7\u671F\uFF0C\u8BF7\u91CD\u65B0\u767B\u5F55\u3002" };
    }
    let tokens;
    try {
      tokens = await this.oidc.poll(
        {
          deviceCode: pending.deviceCode,
          userCode: pending.userCode,
          verificationUri: pending.authorizationUrl,
          verificationUriComplete: pending.authorizationUrl,
          expiresIn: Math.max(Math.ceil((pending.expiresAt - this.now()) / 1e3), 1),
          interval: Math.max(Math.ceil(pending.intervalMs / 1e3), 1)
        },
        pending.intervalMs
      );
    } catch (error) {
      const oauth = oauthCodeOf(error);
      if (oauth === "authorization_pending") {
        return { status: "pending", challenge: loginChallenge(state) };
      }
      if (oauth === "slow_down") {
        const intervalMs = pending.intervalMs + 5e3;
        await this.store.write({ ...state, pendingLogin: { ...pending, intervalMs } });
        return { status: "pending", challenge: loginChallenge({ ...state, pendingLogin: { ...pending, intervalMs } }) };
      }
      if (oauth === "access_denied") {
        const next3 = { ...state };
        delete next3.pendingLogin;
        await this.store.write(next3);
        return { status: "denied", code: "LOGIN_DENIED", message: "GoofToken \u767B\u5F55\u88AB\u62D2\u7EDD\u3002" };
      }
      if (oauth === "expired_token") {
        const next3 = { ...state };
        delete next3.pendingLogin;
        await this.store.write(next3);
        return { status: "expired", code: "LOGIN_EXPIRED", message: "\u8BBE\u5907\u6388\u6743\u5DF2\u8FC7\u671F\uFF0C\u8BF7\u91CD\u65B0\u767B\u5F55\u3002" };
      }
      if (isTransient(error) && error instanceof GoofTokenError) {
        return { status: "error", code: error.code, message: messageOf(error), retryable: true };
      }
      const next2 = { ...state };
      delete next2.pendingLogin;
      await this.store.write(next2);
      return {
        status: "error",
        code: error instanceof GoofTokenError ? error.code : "OIDC_FAILED",
        message: messageOf(error),
        retryable: false
      };
    }
    const grant = {
      issuer: this.config.issuerUrl,
      clientId: this.config.clientId,
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken ?? "",
      expiresAt: this.now() + tokens.expiresIn * 1e3
    };
    const next = { ...state, grant };
    delete next.pendingLogin;
    delete next.credential;
    delete next.selection;
    let account = state.account;
    try {
      const info = await fetchUserInfo(grant, { fetch: this.fetchImpl, timeoutMs: this.config.requestTimeoutMs });
      account = mergeAccount(account, {
        sub: info.sub,
        email: info.email,
        name: info.name ?? info.preferredUsername,
        picture: info.picture
      });
      next.account = account;
    } catch (error) {
      this.log.debug(`\u8BFB\u53D6 GoofToken \u8D26\u53F7\u4FE1\u606F\u5931\u8D25\uFF1A${messageOf(error)}`);
    }
    await this.store.write(next);
    this.log.info("GoofToken OIDC \u767B\u5F55\u6210\u529F");
    return { status: "authorized", grant, account };
  }
  /** Wait for device authorization; useful for CLI and interactive commands. */
  async waitForLogin(options = {}) {
    const state = await this.store.read();
    if (state.pendingLogin && state.pendingLogin.expiresAt > this.now()) {
      await options.onChallenge?.(challengeOf(state));
    } else if (!state.grant) {
      const challenge = await this.beginLogin();
      await options.onChallenge?.(challenge);
    } else {
      return state.grant;
    }
    const deadline = Math.min(
      (await this.store.read()).pendingLogin?.expiresAt ?? Infinity,
      this.now() + (options.timeoutMs ?? 10 * 6e4)
    );
    let failures = 0;
    while (this.now() < deadline) {
      const poll = await this.pollLogin();
      if (poll.status === "authorized") return poll.grant;
      if (poll.status === "pending") {
        failures = 0;
        const interval = Math.max(poll.challenge.intervalMs, 1e3);
        await this.sleep(Math.min(interval, Math.max(deadline - this.now(), 0)));
        continue;
      }
      if (poll.status === "error" && poll.retryable) {
        failures += 1;
        if (failures >= MAX_TRANSIENT_LOGIN_FAILURES) {
          throw new GoofTokenError("OIDC_NETWORK", poll.message);
        }
        await this.sleep(Math.min(1e3 * failures, 1e4));
        continue;
      }
      throw new GoofTokenError(
        poll.status === "expired" ? "LOGIN_EXPIRED" : poll.status === "denied" ? "LOGIN_DENIED" : "LOGIN_CANCELLED",
        poll.message
      );
    }
    throw new GoofTokenError("LOGIN_EXPIRED", "\u767B\u5F55\u8D85\u65F6\uFF1A\u77ED\u7801\u5DF2\u8FC7\u671F\u6216\u7F51\u7EDC\u4E2D\u65AD\uFF0C\u8BF7\u91CD\u65B0\u767B\u5F55\u3002");
  }
  /** Device-code request can be retried safely: no code has been issued yet. */
  async startDeviceWithRetry() {
    let lastError;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        return await this.oidc.start();
      } catch (error) {
        lastError = error;
        if (!isTransient(error) || attempt >= 2) break;
        await this.sleep(attempt === 0 ? 300 : 1e3);
      }
    }
    if (lastError instanceof GoofTokenError) throw lastError;
    throw new GoofTokenError("OIDC_FAILED", `\u7533\u8BF7\u8BBE\u5907\u6388\u6743\u5931\u8D25\uFF1A${messageOf(lastError)}`, { cause: lastError });
  }
  async cancelLogin() {
    const state = await this.store.read();
    if (!state.pendingLogin) return;
    const next = { ...state };
    delete next.pendingLogin;
    await this.store.write(next);
  }
  /** Resolve a usable grant, refreshing it shortly before expiry. */
  async ensureGrant() {
    const state = await this.store.read();
    const grant = state.grant;
    if (!grant) throw new GoofTokenError("LOGIN_REQUIRED", "\u9700\u8981\u5148\u767B\u5F55 GoofToken\u3002");
    if (grant.expiresAt - this.now() > LOGIN_REFRESH_MARGIN_MS) return grant;
    if (!grant.refreshToken) {
      throw new GoofTokenError("LOGIN_REQUIRED", "GoofToken \u767B\u5F55\u5DF2\u8FC7\u671F\uFF0C\u8BF7\u91CD\u65B0\u767B\u5F55\u3002");
    }
    let refreshed;
    try {
      refreshed = await this.oidc.refresh(grant);
    } catch (error) {
      throw new GoofTokenError(isTransient(error) ? "OIDC_NETWORK" : "OIDC_FAILED", `\u5237\u65B0 GoofToken \u767B\u5F55\u5931\u8D25\uFF1A${messageOf(error)}`, {
        cause: error
      });
    }
    if (!refreshed) {
      const next2 = { ...state };
      delete next2.grant;
      await this.store.write(next2);
      throw new GoofTokenError("LOGIN_REQUIRED", "GoofToken \u767B\u5F55\u5DF2\u5931\u6548\uFF0C\u8BF7\u91CD\u65B0\u767B\u5F55\u3002");
    }
    const next = {
      issuer: refreshed.issuer,
      clientId: refreshed.clientId,
      accessToken: refreshed.accessToken,
      refreshToken: refreshed.refreshToken,
      expiresAt: refreshed.expiresAt
    };
    await this.store.write({ ...state, grant: next });
    this.log.debug("GoofToken access token \u5DF2\u5237\u65B0");
    return next;
  }
  /** Force a refresh even when the access token has not reached the expiry margin. */
  async refreshGrantNow() {
    const state = await this.store.read();
    const grant = state.grant;
    if (!grant?.refreshToken) throw new GoofTokenError("LOGIN_REQUIRED", "GoofToken \u767B\u5F55\u5DF2\u5931\u6548\uFF0C\u8BF7\u91CD\u65B0\u767B\u5F55\u3002");
    const refreshed = await this.oidc.refresh(grant);
    if (!refreshed) {
      const next2 = { ...state };
      delete next2.grant;
      await this.store.write(next2);
      throw new GoofTokenError("LOGIN_REQUIRED", "GoofToken \u767B\u5F55\u5DF2\u5931\u6548\uFF0C\u8BF7\u91CD\u65B0\u767B\u5F55\u3002");
    }
    const next = {
      issuer: refreshed.issuer,
      clientId: refreshed.clientId,
      accessToken: refreshed.accessToken,
      refreshToken: refreshed.refreshToken,
      expiresAt: refreshed.expiresAt
    };
    await this.store.write({ ...state, grant: next });
    return next;
  }
  /** Manual key path used when the server does not expose provisioning. */
  async setManualCredential(apiKey, gatewayBaseUrl) {
    const key = apiKey.trim();
    if (!key) throw new GoofTokenError("SETUP_INVALID", "API Key \u4E0D\u80FD\u4E3A\u7A7A\u3002");
    if (!/^[\x21-\x7E]+$/.test(key)) throw new GoofTokenError("SETUP_INVALID", "API Key \u53EA\u80FD\u5305\u542B\u53EF\u6253\u5370 ASCII \u5B57\u7B26\u3002");
    const gateway = (gatewayBaseUrl?.trim() || this.config.gatewayUrl).replace(/\/+$/, "");
    const catalog = await fetchGatewayModels(gateway, key, { fetch: this.fetchImpl, timeoutMs: this.config.requestTimeoutMs });
    if (catalog.length === 0) throw new GoofTokenError("MODELS_FAILED", "GoofToken \u6A21\u578B\u76EE\u5F55\u4E3A\u7A7A\uFF0C\u65E0\u6CD5\u9A8C\u8BC1 Key\u3002");
    const state = await this.store.read();
    const configuredAt = this.now();
    const credential = { source: "manual", value: key, gatewayBaseUrl: gateway, configuredAt };
    await this.store.write({
      ...state,
      credential,
      account: mergeAccount(state.account, {
        keySource: "manual",
        gatewayBaseUrl: gateway,
        configuredAt
      })
    });
    this.invalidateCaches();
    return { key, gatewayBaseUrl: gateway, source: "manual", account: (await this.store.read()).account };
  }
  /**
   * Ensure a provisioned (or manual) key exists and return it.
   * Auto provisioning is idempotent on the server and reuses the user's key.
   */
  async ensureCredentials() {
    const state = await this.store.read();
    if (state.credential?.value) {
      return {
        key: state.credential.value,
        gatewayBaseUrl: state.credential.gatewayBaseUrl,
        source: state.credential.source,
        account: state.account
      };
    }
    const grant = await this.ensureGrant();
    let provisioned;
    try {
      provisioned = await provisionAccount(grant, { fetch: this.fetchImpl, timeoutMs: this.config.requestTimeoutMs, sleep: this.sleep });
    } catch (error) {
      if (error instanceof GoofTokenError && error.code === "PROVISION_UNAUTHORIZED" && grant.refreshToken) {
        const refreshed = await this.refreshGrantNow();
        provisioned = await provisionAccount(refreshed, {
          fetch: this.fetchImpl,
          timeoutMs: this.config.requestTimeoutMs,
          sleep: this.sleep
        });
      } else {
        throw error;
      }
    }
    const configuredAt = this.now();
    const credential = {
      source: "auto",
      value: provisioned.apiKey.value,
      keyId: provisioned.apiKey.id,
      keyName: provisioned.apiKey.name,
      gatewayBaseUrl: provisioned.gatewayBaseUrl,
      configuredAt
    };
    const account = mergeAccount(state.account, {
      userId: provisioned.account.userId || void 0,
      email: provisioned.account.email || void 0,
      name: provisioned.account.name || void 0,
      tierCode: provisioned.account.tierCode || void 0,
      tierName: provisioned.account.tierName || void 0,
      keyId: provisioned.apiKey.id || void 0,
      keyName: provisioned.apiKey.name,
      keySource: "auto",
      gatewayBaseUrl: provisioned.gatewayBaseUrl,
      configuredAt
    });
    const current = await this.store.read();
    await this.store.write({ ...current, credential, account });
    this.invalidateCaches();
    this.log.info(
      `\u5DF2\u83B7\u53D6 GoofToken AI API Key\uFF1A${provisioned.apiKey.name}\uFF08${provisioned.apiKey.reused ? "\u590D\u7528" : "\u65B0\u5EFA"}\uFF09`
    );
    return { key: credential.value, gatewayBaseUrl: credential.gatewayBaseUrl, source: "auto", account };
  }
  async refreshAccount() {
    const grant = await this.ensureGrant();
    const info = await fetchUserInfo(grant, { fetch: this.fetchImpl, timeoutMs: this.config.requestTimeoutMs });
    const state = await this.store.read();
    const account = mergeAccount(state.account, {
      sub: info.sub,
      email: info.email,
      name: info.name ?? info.preferredUsername,
      picture: info.picture
    });
    await this.store.write({ ...state, account });
    return account;
  }
  async models(options = {}) {
    if (!options.force && this.modelsCache && this.now() - this.modelsCache.at < MODELS_TTL_MS) {
      return this.modelsCache.models;
    }
    const credentials = await this.ensureCredentials();
    let models;
    try {
      models = await fetchGatewayModels(credentials.gatewayBaseUrl, credentials.key, {
        fetch: this.fetchImpl,
        timeoutMs: this.config.requestTimeoutMs
      });
    } catch (error) {
      throw new GoofTokenError("MODELS_FAILED", messageOf(error), { cause: error });
    }
    if (models.length === 0) throw new GoofTokenError("MODELS_FAILED", "GoofToken \u6A21\u578B\u76EE\u5F55\u4E3A\u7A7A\u3002");
    this.modelsCache = { models, at: this.now() };
    return models;
  }
  async usage(options = {}) {
    if (!options.force && this.usageCache && this.now() - this.usageCache.at < USAGE_SNAPSHOT_TTL_MS) {
      return this.usageCache.usage;
    }
    const credentials = await this.ensureCredentials();
    let usage;
    try {
      usage = await fetchGatewayUsage(credentials.gatewayBaseUrl, credentials.key, {
        fetch: this.fetchImpl,
        timeoutMs: this.config.requestTimeoutMs
      });
    } catch (error) {
      throw new GoofTokenError("USAGE_FAILED", messageOf(error), { cause: error });
    }
    this.usageCache = { usage, at: this.now() };
    return usage;
  }
  /** Catalog + a valid model selection, provisioning credentials when needed. */
  async setupSnapshot(ids, preferred = "") {
    const credentials = await this.ensureCredentials();
    const catalog = await this.models();
    let selection;
    if (ids && ids.length > 0) {
      const found = selectionFromIds(catalog, ids, preferred);
      if (!found) throw new GoofTokenError("SETUP_INVALID", "\u6A21\u578B\u76EE\u5F55\u5DF2\u53D8\u5316\uFF0C\u8BF7\u91CD\u65B0\u9009\u62E9\u3002");
      selection = found;
    } else {
      const state = await this.store.read();
      if (state.selection && selectionFromIds(catalog, state.selection.ids, preferred)) {
        selection = {
          ids: state.selection.ids,
          defaultModel: state.selection.defaultModel,
          fallback: state.selection.fallback
        };
      } else {
        const recommended = defaultModelSelection(catalog, preferred);
        selection = { ...recommended, fallback: true };
      }
    }
    await this.saveSelection(selection.ids, selection.defaultModel, selection.fallback);
    return { credentials, catalog, selection };
  }
  async saveSelection(ids, defaultModel, fallback = false) {
    const catalog = await this.models();
    const available = new Set(catalog.map((model) => model.id));
    const cleaned = [...new Set(ids.filter((id) => typeof id === "string" && id.trim()).map((id) => id.trim()))];
    if (cleaned.length === 0) throw new GoofTokenError("SETUP_INVALID", "\u81F3\u5C11\u9009\u62E9\u4E00\u4E2A\u6A21\u578B\u3002");
    const unknown = cleaned.filter((id) => !available.has(id));
    if (unknown.length > 0) throw new GoofTokenError("SETUP_INVALID", `\u6A21\u578B\u76EE\u5F55\u4E2D\u6CA1\u6709\u8FD9\u4E9B\u8C03\u7528 ID\uFF1A${unknown.join("\u3001")}`);
    const selected = catalog.filter((model) => cleaned.includes(model.id));
    const chosenDefault = defaultModel?.trim();
    const next = {
      ids: selected.map((model) => model.id),
      defaultModel: chosenDefault && cleaned.includes(chosenDefault) ? chosenDefault : selected[0].id,
      fallback
    };
    const state = await this.store.read();
    await this.store.write({ ...state, selection: next });
    return next;
  }
  async search(query, limit) {
    const credentials = await this.ensureCredentials();
    return searchWeb(credentials.gatewayBaseUrl, credentials.key, query, {
      limit,
      fetch: this.fetchImpl,
      timeoutMs: Math.max(this.config.requestTimeoutMs, 3e4)
    });
  }
  async logout() {
    const state = await this.store.read();
    if (state.grant) {
      try {
        await this.oidc.revoke(state.grant);
      } catch (error) {
        this.log.debug(`\u540A\u9500 GoofToken \u767B\u5F55\u5931\u8D25\uFF1A${messageOf(error)}`);
      }
    }
    await this.store.clear();
    this.invalidateCaches();
  }
  /** Drop process-local caches after login, logout or credential changes. */
  invalidateCaches() {
    this.modelsCache = null;
    this.usageCache = null;
  }
};

// ../gooftoken-harness-core/src/cli.ts
function openBrowser(url) {
  const platform = process.platform;
  const command = platform === "darwin" ? "open" : platform === "win32" ? "rundll32" : "xdg-open";
  const args = platform === "win32" ? ["url.dll,FileProtocolHandler", url] : [url];
  try {
    const child = spawn(command, args, { stdio: "ignore", detached: true });
    child.on("error", () => void 0);
    child.unref();
  } catch {
  }
}
async function readSecretFromStdin(prompt = "API Key: ") {
  const { createInterface: createInterface2 } = await import("node:readline/promises");
  const rl = createInterface2({ input: process.stdin, output: process.stderr });
  try {
    const value = await rl.question(prompt);
    return value.trim();
  } finally {
    rl.close();
  }
}
async function readSecretFromFile(path) {
  const text = await readFile2(path, "utf8");
  return text.trim();
}

// src/cli.ts
init_errors();
init_format();
init_mcp();

// src/byok.ts
init_constants();
var BYOK_NOTES = [
  "\u6A21\u578B\u63A5\u5165\u53EA\u80FD\u8D70 BYOK\uFF1ACursor \u6CA1\u6709\u5B9E\u73B0 VS Code LM API\uFF0C\u6269\u5C55\u65E0\u6CD5\u5411 Cursor Chat \u6CE8\u518C\u6A21\u578B\u3002",
  "\u4EC5\u672C\u5730 Chat/Agent \u751F\u6548\uFF1B\u8BF7\u6C42\u7ECF Cursor \u540E\u7AEF\u4EE3\u53D1\uFF0CCursor \u4F1A\u770B\u5230 GoofToken API Key\u3002",
  "Cursor Plus/Free \u4E0D\u652F\u6301\u81EA\u5B9A\u4E49 OpenAI Base URL\uFF1BTeams/Enterprise \u7BA1\u7406\u5458\u53EF\u80FD\u5DF2\u7981\u7528\u3002",
  "\u53EA\u652F\u6301 OpenAI \u517C\u5BB9\u8DEF\u5F84\uFF0CCursor \u6CA1\u6709 Anthropic Base URL \u8986\u76D6\u9879\u3002",
  "\u6A21\u578B\u9700\u7528\u7CBE\u786E\u8C03\u7528 ID \u624B\u52A8\u6DFB\u52A0\uFF08\u201C+ Add Custom Model\u201D\uFF09\uFF0C\u4F8B\u5982 deepseek-v4-pro-standard\u3002",
  "GoofToken \u7F51\u5173\u5FC5\u987B\u516C\u7F51\u53EF\u8FBE\uFF1BCursor \u540E\u7AEF\u4F1A\u62E6\u622A\u79C1\u7F51\u4E0E\u56DE\u73AF\u5730\u5740\u3002",
  "\u4E0D\u8981\u624B\u52A8\u4FEE\u6539 state.vscdb\uFF1ACursor \u4F1A\u8986\u76D6\uFF0C\u5347\u7EA7\u540E\u4E5F\u53EF\u80FD\u5931\u6548\u3002"
];
function byokBaseUrl(gatewayBaseUrl = GOOFTOKEN_GATEWAY) {
  const base = gatewayBaseUrl.trim().replace(/\/+$/, "");
  return base.endsWith("/v1") ? base : `${base}/v1`;
}
function buildByokGuide(input = {}) {
  const baseUrl = byokBaseUrl(input.gatewayBaseUrl);
  const modelIds = [...new Set((input.modelIds ?? []).map((id) => id.trim()).filter(Boolean))];
  const steps = [
    "\u6253\u5F00 Cursor Settings \u2192 Models\uFF08\u547D\u4EE4\u9762\u677F\uFF1AGoofToken: \u6253\u5F00 Cursor \u8BBE\u7F6E\uFF09\u3002",
    "\u5728 OpenAI API Key \u586B\u5165 GoofToken API Key\uFF08\u547D\u4EE4\uFF1AGoofToken: \u590D\u5236 API Key\uFF09\u3002",
    `\u5F00\u542F Override OpenAI Base URL\uFF0C\u586B\u5165 ${baseUrl}\u3002`,
    modelIds.length > 0 ? `\u70B9\u51FB \u201C+ Add Custom Model\u201D\uFF0C\u9010\u4E2A\u8F93\u5165\u4EE5\u4E0B\u8C03\u7528 ID\uFF1A${modelIds.join("\u3001")}\u3002` : "\u70B9\u51FB \u201C+ Add Custom Model\u201D\uFF0C\u8F93\u5165 GoofToken \u6A21\u578B\u76EE\u5F55\u4E2D\u7684\u7CBE\u786E\u8C03\u7528 ID\u3002",
    "\u4FDD\u5B58\u540E\u5728\u672C\u5730 Chat/Agent \u4E2D\u9009\u62E9\u521A\u6DFB\u52A0\u7684\u81EA\u5B9A\u4E49\u6A21\u578B\u3002"
  ];
  return { baseUrl, modelIds, steps, notes: [...BYOK_NOTES] };
}
function formatByokGuide(guide) {
  const lines = ["GoofToken \xD7 Cursor BYOK \u6307\u5F15", "", `Base URL\uFF1A${guide.baseUrl}`];
  if (guide.modelIds.length > 0) {
    lines.push("\u6A21\u578B\u8C03\u7528 ID\uFF1A");
    for (const id of guide.modelIds) lines.push(`  - ${id}`);
  } else {
    lines.push("\u6A21\u578B\u8C03\u7528 ID\uFF1A\u8BF7\u5148\u5728\u6269\u5C55\u7684\u201C\u9009\u62E9\u6A21\u578B\u201D\u4E2D\u52FE\u9009\u3002");
  }
  lines.push("", "\u624B\u52A8\u6B65\u9AA4\uFF1A");
  guide.steps.forEach((step, index) => lines.push(`${index + 1}. ${step}`));
  lines.push("", "\u9650\u5236\uFF1A");
  for (const note of guide.notes) lines.push(`- ${note}`);
  return lines.join("\n");
}

// src/cli-args.ts
function parseCliArgs(argv) {
  const first = argv[0];
  const command = first && !first.startsWith("-") ? first : "help";
  const args = [];
  const flags = {};
  const start = command === "help" && first?.startsWith("-") ? 0 : 1;
  for (let index = start; index < argv.length; index += 1) {
    const token = argv[index];
    if (!token.startsWith("--")) {
      args.push(token);
      continue;
    }
    const [rawKey, rawValue] = token.slice(2).split("=", 2);
    if (!rawKey) continue;
    if (rawValue !== void 0) {
      flags[rawKey] = rawValue;
      continue;
    }
    const next = argv[index + 1];
    if (next !== void 0 && !next.startsWith("-")) {
      flags[rawKey] = next;
      index += 1;
    } else {
      flags[rawKey] = true;
    }
  }
  return { command, args, flags };
}
function boolFlag(flags, name, fallback = false) {
  const value = flags[name];
  if (value === void 0) return fallback;
  if (value === true) return true;
  if (value === false) return false;
  return value !== "0" && value !== "false" && value !== "no";
}
function stringFlag(flags, name) {
  const value = flags[name];
  return typeof value === "string" && value.trim() ? value.trim() : void 0;
}
function listFlag(flags, name) {
  const value = stringFlag(flags, name);
  if (!value) return [];
  return [...new Set(value.split(",").map((item) => item.trim()).filter(Boolean))];
}

// src/constants.ts
var HARNESS = "cursor";
var PLUGIN_VERSION = "0.1.4";
var MCP_SERVER_NAME = "gooftoken";

// src/mcp-config.ts
function buildCursorMcpRegistration(options) {
  const env = {};
  if (options.electron) env.ELECTRON_RUN_AS_NODE = "1";
  if (options.statePath?.trim()) env.GOOFTOKEN_STATE = options.statePath.trim();
  const server = {
    command: options.nodePath,
    args: [options.mcpScriptPath]
  };
  if (Object.keys(env).length > 0) server.env = env;
  return { name: options.serverName ?? MCP_SERVER_NAME, server };
}
function buildCursorMcpJson(registration) {
  return { mcpServers: { [registration.name]: registration.server } };
}
function formatCursorMcpJson(registration) {
  return JSON.stringify(buildCursorMcpJson(registration), null, 2);
}
var MCP_CONFIG_LOCATIONS = [
  "\u9879\u76EE\uFF1A.cursor/mcp.json\uFF08\u9876\u5C42 mcpServers\uFF09",
  "\u5168\u5C40\uFF1A~/.cursor/mcp.json\uFF08\u9876\u5C42 mcpServers\uFF09",
  "Cursor \u63D2\u4EF6\uFF1A\u63D2\u4EF6\u6839\u76EE\u5F55 mcp.json \u81EA\u52A8\u53D1\u73B0"
];

// src/service.ts
function cursorStatePath(override) {
  return override?.trim() || defaultStatePath(HARNESS);
}
function createCursorService(options = {}) {
  return new GoofTokenService({
    harness: HARNESS,
    statePath: options.store ? void 0 : cursorStatePath(options.statePath),
    store: options.store,
    config: {
      issuerUrl: options.issuerUrl,
      gatewayUrl: options.gatewayUrl,
      clientId: options.clientId
    },
    fetch: options.fetch,
    now: options.now,
    sleep: options.sleep,
    logger: options.logger
  });
}

// src/cli.ts
var defaultStreams = {
  out: (text) => process.stdout.write(text.endsWith("\n") ? text : `${text}
`),
  err: (text) => process.stderr.write(text.endsWith("\n") ? text : `${text}
`)
};
var HELP = `GoofToken \xD7 Cursor \u96C6\u6210 CLI

\u7528\u6CD5\uFF1Agooftoken-cursor <command> [options]

\u547D\u4EE4\uFF1A
  login [--no-browser] [--manual-key | --manual-key-file <path>]  \u8BBE\u5907\u7801\u767B\u5F55\u6216\u4FDD\u5B58\u624B\u52A8 API Key
  logout                                      \u9000\u51FA\u5E76\u6E05\u7406\u672C\u673A\u51ED\u636E
  status [--json]                             \u8D26\u53F7\u4E0E\u4FDD\u5B58\u72B6\u6001
  usage [--json] [--force]                    \u8BA2\u9605\u989D\u5EA6
  models [--json] [--selected-only] [--force] \u6A21\u578B\u76EE\u5F55\u4E0E\u5DF2\u9009\u6A21\u578B
  search <query> [--limit 5] [--json]         \u901A\u8FC7 GoofToken \u641C\u7D22\u7F51\u9875
  setup [--models id1,id2] [--default id] [--json]
                                              \u4FDD\u5B58\u6A21\u578B\u9009\u62E9\u5E76\u8F93\u51FA BYOK \u6307\u5F15\u4E0E MCP \u914D\u7F6E
  mcp                                         \u542F\u52A8 MCP stdio \u670D\u52A1
  help / version

\u5168\u5C40\u9009\u9879\uFF1A
  --state <path>       \u8986\u76D6\u72B6\u6001\u6587\u4EF6\u8DEF\u5F84\uFF08\u9ED8\u8BA4 ~/.gooftoken/cursor/state.json\uFF09
  --issuer <url>       \u8986\u76D6 OIDC issuer
  --gateway <url>      \u8986\u76D6\u7F51\u5173\u5730\u5740
  --client-id <id>     \u8986\u76D6 OIDC client_id

\u6CE8\u610F\uFF1A\u672C CLI \u4E0D\u6253\u5370 API Key\uFF1BBYOK \u6307\u5F15\u4E0E MCP \u914D\u7F6E\u5747\u4E0D\u5305\u542B Key\u3002
`;
function makeService(flags, options) {
  if (options.service) return options.service;
  return createCursorService({
    statePath: stringFlag(flags, "state"),
    issuerUrl: stringFlag(flags, "issuer"),
    gatewayUrl: stringFlag(flags, "gateway"),
    clientId: stringFlag(flags, "client-id")
  });
}
function print(lines, streams) {
  for (const line of lines) streams.out(line);
}
function mcpJsonFor(service, options) {
  const registration = buildCursorMcpRegistration({
    nodePath: options.nodePath ?? process.execPath,
    mcpScriptPath: options.mcpScriptPath ?? "bin/mcp.mjs",
    statePath: service.statePath
  });
  return { registration, mcpJson: buildCursorMcpJson(registration) };
}
async function runLogin(service, flags, options, streams) {
  if (flags["manual-key"] !== void 0 || flags["manual-key-file"] !== void 0) {
    if (typeof flags["manual-key"] === "string") {
      throw new GoofTokenError("SETUP_INVALID", "\u4E0D\u8981\u628A API Key \u653E\u5728\u547D\u4EE4\u884C\u53C2\u6570\u4E2D\uFF1B\u8BF7\u7528 `login --manual-key` \u4ECE stdin \u8F93\u5165\uFF0C\u6216 `--manual-key-file <path>`\u3002");
    }
    const keyFile = stringFlag(flags, "manual-key-file");
    const manualKey = keyFile ? await readSecretFromFile(keyFile) : await readSecretFromStdin("GoofToken API Key\uFF08\u4E0D\u4F1A\u5199\u5165 shell \u5386\u53F2\uFF09: ");
    if (!manualKey) throw new GoofTokenError("SETUP_INVALID", "\u6CA1\u6709\u8BFB\u5230 API Key\u3002");
    const credentials2 = await service.setManualCredential(manualKey, stringFlag(flags, "gateway"));
    streams.out(`\u5DF2\u4FDD\u5B58\u624B\u52A8 API Key\uFF08\u7F51\u5173 ${credentials2.gatewayBaseUrl}\uFF09\u3002`);
    const catalog = await service.models({ force: true });
    streams.out(`\u6A21\u578B\u76EE\u5F55\uFF1A${catalog.length} \u4E2A\u53EF\u8C03\u7528 ID\u3002`);
    return;
  }
  const state = await service.getState();
  if (state.grant && state.grant.expiresAt > Date.now()) {
    streams.out("GoofToken \u5DF2\u767B\u5F55\u3002");
  } else {
    const challenge = await service.beginLogin();
    print(formatLoginChallenge(challenge), streams);
    if (!boolFlag(flags, "no-browser")) (options.openBrowser ?? openBrowser)(challenge.authorizationUrl);
    await service.waitForLogin({ onChallenge: () => void 0 });
    streams.out("GoofToken \u767B\u5F55\u6210\u529F\u3002");
  }
  const credentials = await service.ensureCredentials();
  streams.out(`\u5DF2\u83B7\u53D6 AI API Key\uFF08${credentials.source === "auto" ? "\u81EA\u52A8\u7B7E\u53D1" : "\u624B\u52A8"}\uFF09\u3002`);
  print(formatStatus(await service.status()), streams);
}
async function runCursorCli(argv, options = {}) {
  const streams = { ...defaultStreams, ...options.streams };
  const { command, args, flags } = parseCliArgs(argv);
  if (command === "help" || boolFlag(flags, "help")) {
    streams.out(HELP);
    return 0;
  }
  if (command === "version" || boolFlag(flags, "version")) {
    streams.out(PLUGIN_VERSION);
    return 0;
  }
  const service = makeService(flags, options);
  try {
    switch (command) {
      case "login":
        await runLogin(service, flags, options, streams);
        return 0;
      case "logout":
        await service.logout();
        streams.out("\u5DF2\u9000\u51FA GoofToken \u5E76\u6E05\u7406\u672C\u673A\u51ED\u636E\u3002");
        return 0;
      case "status": {
        const status = await service.status();
        if (boolFlag(flags, "json")) streams.out(JSON.stringify(status, null, 2));
        else print(formatStatus(status), streams);
        return 0;
      }
      case "usage": {
        const usage = await service.usage({ force: boolFlag(flags, "force") });
        if (boolFlag(flags, "json")) streams.out(JSON.stringify(usage, null, 2));
        else print(formatUsage(usage, options.now ? options.now() : Date.now()), streams);
        return 0;
      }
      case "models": {
        const [catalog, state] = await Promise.all([
          service.models({ force: boolFlag(flags, "force") }),
          service.getState()
        ]);
        const selection = state.selection;
        const filtered = boolFlag(flags, "selected-only") && selection ? catalog.filter((model) => selection.ids.includes(model.id)) : catalog;
        if (boolFlag(flags, "json")) {
          streams.out(JSON.stringify({ models: filtered, selection: selection ?? null }, null, 2));
        } else {
          print(formatModelCatalog(filtered, selection), streams);
        }
        return 0;
      }
      case "search": {
        const query = args.join(" ").trim();
        if (!query) {
          streams.err("\u9519\u8BEF\uFF1A\u7528\u6CD5 gooftoken-cursor search <\u5173\u952E\u8BCD>");
          return 2;
        }
        const response = await service.search(query, Number(stringFlag(flags, "limit") ?? 5));
        if (boolFlag(flags, "json")) streams.out(JSON.stringify(response, null, 2));
        else streams.out(formatSearchResults(response));
        return 0;
      }
      case "setup": {
        const ids = listFlag(flags, "models");
        const preferred = stringFlag(flags, "default") ?? "";
        const snapshot = await service.setupSnapshot(ids, preferred);
        const guide = buildByokGuide({
          gatewayBaseUrl: snapshot.credentials.gatewayBaseUrl,
          modelIds: snapshot.selection.ids
        });
        const { registration, mcpJson } = mcpJsonFor(service, options);
        if (boolFlag(flags, "json")) {
          streams.out(JSON.stringify({
            harness: service.harness,
            models: snapshot.selection.ids,
            defaultModel: snapshot.selection.defaultModel,
            gatewayBaseUrl: snapshot.credentials.gatewayBaseUrl,
            baseUrl: guide.baseUrl,
            keyConfigured: Boolean(snapshot.credentials.key),
            byok: guide,
            mcp: mcpJson,
            notes: [...MCP_CONFIG_LOCATIONS]
          }, null, 2));
          return 0;
        }
        print(formatByokGuide(guide).split("\n"), streams);
        streams.out("");
        streams.out("MCP \u914D\u7F6E\uFF08\u4E0D\u542B API Key\uFF1BMCP \u670D\u52A1\u4ECE\u72B6\u6001\u6587\u4EF6\u8BFB\u53D6 Key\uFF09\uFF1A");
        streams.out(formatCursorMcpJson(registration));
        streams.out("");
        for (const location of MCP_CONFIG_LOCATIONS) streams.out(`- ${location}`);
        return 0;
      }
      case "mcp":
        await runMcpServer({ service, name: MCP_SERVER_NAME, version: PLUGIN_VERSION });
        return 0;
      default:
        streams.err(`\u672A\u77E5\u547D\u4EE4\uFF1A${command}`);
        streams.err(HELP);
        return 2;
    }
  } catch (error) {
    const text = error instanceof GoofTokenError ? error.message : messageOf(error);
    streams.err(`\u9519\u8BEF\uFF1A${text}`);
    if (process.env.GOOFTOKEN_DEBUG === "1" && error instanceof Error && error.stack) {
      streams.err(error.stack);
    }
    return 1;
  }
}

// src/cli-main.ts
var mcpScriptPath = fileURLToPath(new URL("./mcp.mjs", import.meta.url));
process.exitCode = await runCursorCli(process.argv.slice(2), { mcpScriptPath });
