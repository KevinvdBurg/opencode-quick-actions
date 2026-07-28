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
import { displayError } from "./opencode/errors";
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
  const selection = useRef<Promise<string>>(undefined);
  const [response, setResponse] = useState("");
  const [originalText, setOriginalText] = useState("");
  const [metadata, setMetadata] = useState<AttemptMetadata>();
  const [isLoading, setIsLoading] = useState(true);

  const run = useCallback(
    async (useOpenCodeDefault = false) => {
      const selectedTextPromise = (selection.current ??= getSelectedText());
      controller.current?.abort();
      const attempt = new AbortController();
      controller.current = attempt;
      setResponse("");
      setMetadata(undefined);
      setIsLoading(true);

      let selectedText: string;
      try {
        selectedText = await selectedTextPromise;
      } catch (error) {
        if (selection.current === selectedTextPromise) selection.current = undefined;
        if (attempt.signal.aborted) return;
        const message = "Raycast was unable to get the selected text. Try selecting it in a text editor first.";
        setResponse(`⚠️ ${message}`);
        try {
          await showToast({ style: Toast.Style.Failure, title: message, message: String(error) });
        } finally {
          if (controller.current === attempt) setIsLoading(false);
        }
        return;
      }
      if (attempt.signal.aborted) return;
      setOriginalText(selectedText);

      const toast = await showToast({ style: Toast.Style.Animated, title: toastTitle });
      if (attempt.signal.aborted) return;
      const started = performance.now();
      try {
        const model = await resolveModel(modelScope, useOpenCodeDefault);
        if (attempt.signal.aborted) return;
        const result = await generateText({
          systemPrompt,
          userText: selectedText,
          model,
          sessionTitle: commandTitle,
          signal: attempt.signal,
          onTextUpdate: (text) => {
            if (!attempt.signal.aborted) setResponse(text);
          },
        });
        if (attempt.signal.aborted) return;
        const duration = (performance.now() - started) / 1_000;
        setResponse(result.text);
        setMetadata({ ...result, duration });
        toast.style = Toast.Style.Success;
        toast.title = `Finished in ${duration.toFixed(1)} seconds`;
      } catch (error) {
        if (attempt.signal.aborted) return;
        const message = displayError(error);
        setResponse(`⚠️ ${message}`);
        toast.style = Toast.Style.Failure;
        toast.title = message;
      } finally {
        if (controller.current === attempt) setIsLoading(false);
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
        metadata || (preferences.showOriginalText && originalText) ? (
          <Detail.Metadata>
            {preferences.showOriginalText && originalText ? (
              <Detail.Metadata.Label title="Original Text" text={originalText} />
            ) : null}
            {preferences.showOriginalText && originalText && metadata ? <Detail.Metadata.Separator /> : null}
            {metadata ? (
              <>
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
              </>
            ) : null}
          </Detail.Metadata>
        ) : undefined
      }
    />
  );
}
