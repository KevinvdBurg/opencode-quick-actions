import { getSelectedText, showHUD, type LaunchProps } from "@raycast/api";
import { displayError } from "./opencode/errors";
import { resolveModel } from "./opencode/generate-text";
import { transformAndPaste } from "./transform-and-paste";

export default async function Transform(props: LaunchProps<{ arguments: Arguments.Transform }>) {
  let selectedText: string;
  try {
    selectedText = await getSelectedText();
  } catch {
    await showHUD("Raycast was unable to get the selected text.");
    return;
  }
  try {
    await transformAndPaste({
      systemPrompt: props.arguments.prompt,
      selectedText,
      model: await resolveModel("transform"),
      sessionTitle: "Transform",
    });
  } catch (error) {
    await showHUD(displayError(error));
  }
}
