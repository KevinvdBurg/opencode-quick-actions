import { Clipboard, showHUD } from "@raycast/api";
import { displayError } from "./opencode/errors";
import { generateText } from "./opencode/generate-text";

export interface TransformAndPasteOptions {
  systemPrompt?: string;
  selectedText: string;
  model?: string;
  sessionTitle: string;
}

export async function transformAndPaste(options: TransformAndPasteOptions): Promise<void> {
  await showHUD(options.model ? `Connecting to OpenCode with ${options.model}…` : "Connecting to OpenCode…");
  try {
    const result = await generateText({
      systemPrompt: options.systemPrompt,
      userText: options.selectedText,
      model: options.model,
      sessionTitle: options.sessionTitle,
    });
    await Clipboard.paste(result.text);
    await showHUD("Response pasted to the current application.");
  } catch (error) {
    await showHUD(displayError(error));
  }
}
