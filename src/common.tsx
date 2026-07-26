import {
  Action,
  ActionPanel,
  Detail,
  Icon,
  Toast,
  getPreferenceValues,
  getSelectedText,
  showToast,
  Keyboard,
} from "@raycast/api";
import { useCallback, useEffect, useRef, useState } from "react";
import { displayError, OpenCodeQuickActionError } from "./opencode/errors";
import { generateText, resolveModel, type GenerateTextResult, type ModelScope } from "./opencode/generate-text";
import { sendToSideNote } from "./util";

interface ResultViewProps {
  systemPrompt?: string;
  commandTitle: string;
  toastTitle: string;
  modelScope: ModelScope;
}

interface AttemptMetadata extends GenerateTextResult {
  duration: number;
}

function formatCost(cost: number): string {
  return cost < 0.01 && cost > 0 ? `$${cost.toFixed(4)}` : `$${cost.toFixed(2)}`;
}

export default function ResultView({ systemPrompt, commandTitle, toastTitle, modelScope }: ResultViewProps) {
  const preferences = getPreferenceValues<Preferences>();
  const controller = useRef<AbortController>(undefined);
  const [response, setResponse] = useState("");
  const [metadata, setMetadata] = useState<AttemptMetadata>();
  const [isLoading, setIsLoading] = useState(true);

  const run = useCallback(
    async (useOpenCodeDefault = false) => {
      controller.current?.abort();
      controller.current = new AbortController();
      setResponse("");
      setMetadata(undefined);
      setIsLoading(true);
      const toast = await showToast({ style: Toast.Style.Animated, title: toastTitle });
      const started = performance.now();

      try {
        let selectedText: string;
        try {
          selectedText = await getSelectedText();
        } catch (error) {
          throw new OpenCodeQuickActionError(
            "UNKNOWN",
            "Raycast was unable to get the selected text. Try selecting it in a text editor first.",
            { cause: error },
          );
        }
        const model = await resolveModel(modelScope, useOpenCodeDefault);
        const result = await generateText({
          systemPrompt,
          userText: selectedText,
          model,
          sessionTitle: commandTitle,
          signal: controller.current.signal,
          onTextUpdate: setResponse,
        });
        const duration = (performance.now() - started) / 1_000;
        setResponse(result.text);
        setMetadata({ ...result, duration });
        toast.style = Toast.Style.Success;
        toast.title = `Finished in ${duration.toFixed(1)} seconds`;
      } catch (error) {
        const message = displayError(error);
        setResponse(`⚠️ ${message}`);
        toast.style = Toast.Style.Failure;
        toast.title = message;
      } finally {
        setIsLoading(false);
      }
    },
    [commandTitle, modelScope, systemPrompt, toastTitle],
  );

  useEffect(() => {
    void run();
    return () => controller.current?.abort();
  }, [run]);

  return (
    <Detail
      markdown={response}
      isLoading={isLoading}
      actions={
        !isLoading ? (
          <ActionPanel title="Actions">
            <Action.CopyToClipboard title="Copy Results" content={response} />
            <Action.Paste title="Paste Results" content={response} />
            <Action
              title="Retry"
              icon={Icon.Repeat}
              shortcut={Keyboard.Shortcut.Common.Refresh}
              onAction={() => void run()}
            />
            <Action
              title="Retry with OpenCode Default"
              icon={Icon.ArrowNe}
              shortcut={{ modifiers: ["cmd", "shift"], key: "r" }}
              onAction={() => void run(true)}
            />
            {preferences.sidenote ? (
              <Action
                title="Send to SideNote"
                icon={Icon.Sidebar}
                shortcut={Keyboard.Shortcut.Common.Save}
                onAction={() => sendToSideNote(response)}
              />
            ) : null}
          </ActionPanel>
        ) : undefined
      }
      metadata={
        metadata ? (
          <Detail.Metadata>
            {metadata.providerId ? <Detail.Metadata.Label title="Provider" text={metadata.providerId} /> : null}
            {metadata.modelId ? <Detail.Metadata.Label title="Model" text={metadata.modelId} /> : null}
            {metadata.inputTokens !== undefined ? (
              <Detail.Metadata.Label title="Input Tokens" text={String(metadata.inputTokens)} />
            ) : null}
            {metadata.outputTokens !== undefined ? (
              <Detail.Metadata.Label title="Output Tokens" text={String(metadata.outputTokens)} />
            ) : null}
            <Detail.Metadata.Label title="Duration" text={`${metadata.duration.toFixed(1)} seconds`} />
            {metadata.reportedCost !== undefined ? (
              <Detail.Metadata.Label title="Provider-Reported Cost" text={formatCost(metadata.reportedCost)} />
            ) : null}
          </Detail.Metadata>
        ) : undefined
      }
    />
  );
}
