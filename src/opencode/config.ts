import type { Config, PermissionRuleset } from "@opencode-ai/sdk/v2";

export const QUICK_ACTION_AGENT = "raycast-quick-action";

export const DENY_ALL_PERMISSIONS = [
  {
    permission: "*",
    pattern: "*",
    action: "deny",
  },
] satisfies PermissionRuleset;

export const QUICK_ACTIONS_CONFIG = {
  share: "disabled",
  snapshot: false,
  default_agent: QUICK_ACTION_AGENT,
  agent: {
    [QUICK_ACTION_AGENT]: {
      description: "Transforms text without accessing external tools",
      mode: "primary",
      prompt: "Only respond to the supplied text transformation request. Never invoke tools.",
      permission: {
        "*": "deny",
      },
    },
  },
} satisfies Config;
