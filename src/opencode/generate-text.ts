import { getPreferenceValues, LocalStorage } from "@raycast/api";
import type { AssistantMessage, Part } from "@opencode-ai/sdk/v2";
import { DENY_ALL_PERMISSIONS, QUICK_ACTION_AGENT } from "./config";
import { getOpenCodeRuntime, QUICK_ACTION_DIRECTORY } from "./client";
import { normalizeError, OpenCodeQuickActionError } from "./errors";
import { isVisibleTextDelta, visibleAssistantText, type AssistantTextPart } from "./text-parts";

export const STORED_MODEL_KEY = "opencodeQuickActions.defaultModel";
export const MODEL_SCOPES = [
  "summarize",
  "rewrite",
  "refine",
  "custom",
  "execute",
  "preview",
  "transform",
  "transform-preview",
] as const;
export type ModelScope = (typeof MODEL_SCOPES)[number];

export interface GenerateTextRequest {
  systemPrompt?: string;
  userText: string;
  model?: string;
  sessionTitle: string;
  signal?: AbortSignal;
  onTextUpdate?: (text: string) => void;
}

export interface GenerateTextResult {
  text: string;
  providerId?: string;
  modelId?: string;
  inputTokens?: number;
  outputTokens?: number;
  reportedCost?: number;
}

export interface ParsedModel {
  providerID: string;
  modelID: string;
}

export function parseModel(value?: string): ParsedModel | undefined {
  const model = value?.trim();
  if (!model) return undefined;
  const separator = model.indexOf("/");
  if (separator < 1 || separator === model.length - 1) {
    throw new OpenCodeQuickActionError("INVALID_MODEL", "Model overrides must use provider/model.");
  }
  return {
    providerID: model.slice(0, separator),
    modelID: model.slice(separator + 1),
  };
}

export function modelStorageKey(scope?: ModelScope): string {
  return scope ? `${STORED_MODEL_KEY}.${scope}` : STORED_MODEL_KEY;
}

export async function resolveModel(scope?: ModelScope, useOpenCodeDefault = false): Promise<string | undefined> {
  if (useOpenCodeDefault) return undefined;
  return (
    (scope ? (await LocalStorage.getItem<string>(modelStorageKey(scope)))?.trim() : undefined) ||
    (await LocalStorage.getItem<string>(STORED_MODEL_KEY))?.trim() ||
    undefined
  );
}

function sdkError(result: { error?: unknown }): void {
  if (result.error) throw result.error;
}

function isSecurityEvent(type: string, part?: Part): boolean {
  return (
    type === "permission.asked" ||
    type === "permission.v2.asked" ||
    type.startsWith("session.next.tool.") ||
    (type === "message.part.updated" && part?.type === "tool")
  );
}

export async function generateText(request: GenerateTextRequest): Promise<GenerateTextResult> {
  const runtime = await getOpenCodeRuntime();
  const model = parseModel(request.model);
  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(new OpenCodeQuickActionError("TIMEOUT", "OpenCode took too long to respond.")),
    120_000,
  );
  const cancel = () => controller.abort(request.signal?.reason);
  request.signal?.addEventListener("abort", cancel, { once: true });

  let sessionID: string | undefined;
  let completed = false;
  let assistant: AssistantMessage | undefined;
  const textByPart = new Map<string, AssistantTextPart>();
  const partTypes = new Map<string, Part["type"]>();
  const partOrder: string[] = [];

  function currentText(): string {
    return visibleAssistantText(
      partOrder.flatMap((id) => {
        const part = textByPart.get(id);
        return part ? [part] : [];
      }),
      assistant?.id,
    );
  }

  function setPart(part: AssistantTextPart): void {
    const previous = textByPart.get(part.id);
    if (!previous) partOrder.push(part.id);
    textByPart.set(part.id, {
      ...previous,
      ...part,
      synthetic: part.synthetic ?? previous?.synthetic,
      ignored: part.ignored ?? previous?.ignored,
    });
    request.onTextUpdate?.(currentText());
  }

  try {
    const created = await runtime.client.session.create(
      {
        directory: QUICK_ACTION_DIRECTORY,
        title: `Raycast: ${request.sessionTitle}`,
        agent: runtime.managed ? QUICK_ACTION_AGENT : undefined,
        model: model ? { id: model.modelID, providerID: model.providerID } : undefined,
        permission: DENY_ALL_PERMISSIONS,
      },
      { signal: controller.signal },
    );
    sdkError(created);
    sessionID = created.data?.id;
    if (!sessionID) throw new Error("OpenCode did not create a session.");

    const subscription = await runtime.client.event.subscribe(
      { directory: QUICK_ACTION_DIRECTORY },
      { signal: controller.signal },
    );
    const consumeEvents = (async () => {
      for await (const event of subscription.stream) {
        const properties = event.properties as {
          sessionID?: string;
          messageID?: string;
          partID?: string;
          field?: string;
          delta?: string;
          info?: AssistantMessage;
          part?: Part;
          error?: unknown;
        };
        if (properties.sessionID && properties.sessionID !== sessionID) continue;

        if (isSecurityEvent(event.type, properties.part)) {
          throw new OpenCodeQuickActionError("SECURITY_POLICY_VIOLATION", "OpenCode attempted a disabled tool action.");
        }
        if (event.type === "session.error") throw properties.error ?? new Error("OpenCode session failed.");
        if (event.type === "message.updated" && properties.info?.role === "assistant") {
          assistant = properties.info;
          request.onTextUpdate?.(currentText());
        }
        if (
          event.type === "message.part.delta" &&
          properties.field === "text" &&
          properties.messageID &&
          properties.partID &&
          properties.delta &&
          isVisibleTextDelta(partTypes.get(properties.partID))
        ) {
          const previous = textByPart.get(properties.partID);
          setPart({
            id: properties.partID,
            messageID: properties.messageID,
            text: (previous?.text ?? "") + properties.delta,
            synthetic: previous?.synthetic,
            ignored: previous?.ignored,
          });
        }
        if (event.type === "message.part.updated" && properties.part) {
          partTypes.set(properties.part.id, properties.part.type);
          if (properties.part.type === "text") {
            setPart({
              id: properties.part.id,
              messageID: properties.part.messageID,
              text: properties.part.text,
              synthetic: properties.part.synthetic,
              ignored: properties.part.ignored,
            });
          } else if (textByPart.delete(properties.part.id)) {
            request.onTextUpdate?.(currentText());
          }
        }
        if (event.type === "session.idle") break;
      }
    })();

    const prompted = await runtime.client.session.promptAsync(
      {
        sessionID,
        directory: QUICK_ACTION_DIRECTORY,
        agent: runtime.managed ? QUICK_ACTION_AGENT : undefined,
        model,
        system: request.systemPrompt,
        parts: [{ type: "text", text: request.userText }],
      },
      { signal: controller.signal },
    );
    sdkError(prompted);
    await consumeEvents;

    if (!assistant || !currentText()) {
      const messages = await runtime.client.session.messages(
        { sessionID, directory: QUICK_ACTION_DIRECTORY, limit: 4 },
        { signal: controller.signal },
      );
      sdkError(messages);
      const latest = [...(messages.data ?? [])].reverse().find((message) => message.info.role === "assistant");
      if (latest?.info.role === "assistant") assistant = latest.info;
      for (const part of latest?.parts ?? []) {
        if (part.type === "text") {
          setPart({
            id: part.id,
            messageID: part.messageID,
            text: part.text,
            synthetic: part.synthetic,
            ignored: part.ignored,
          });
        }
      }
    }

    const text = currentText();
    if (!text) throw new OpenCodeQuickActionError("NO_TEXT", "OpenCode returned no text.");

    completed = true;
    return {
      text,
      providerId: assistant?.providerID ?? model?.providerID,
      modelId: assistant?.modelID ?? model?.modelID,
      inputTokens: assistant?.tokens.input,
      outputTokens: assistant?.tokens.output,
      reportedCost: Number.isFinite(assistant?.cost) ? assistant?.cost : undefined,
    };
  } catch (error) {
    if (controller.signal.aborted) {
      const reason = controller.signal.reason;
      if (reason instanceof OpenCodeQuickActionError) throw reason;
      throw new OpenCodeQuickActionError("CANCELLED", "The request was cancelled.", { cause: error });
    }
    throw normalizeError(error);
  } finally {
    clearTimeout(timeout);
    request.signal?.removeEventListener("abort", cancel);
    if (sessionID) {
      if (!completed) {
        await runtime.client.session.abort({ sessionID, directory: QUICK_ACTION_DIRECTORY }).catch(() => undefined);
      }
      const keep = getPreferenceValues<Preferences>().keepSessions;
      if (!completed || !keep) {
        await runtime.client.session.delete({ sessionID, directory: QUICK_ACTION_DIRECTORY }).catch(() => undefined);
      }
    }
  }
}
