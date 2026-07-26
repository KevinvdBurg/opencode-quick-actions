import { getSelectedText, showHUD } from "@raycast/api";
import { displayError } from "./opencode/errors";
import { resolveModel } from "./opencode/generate-text";
import { transformAndPaste } from "./transform-and-paste";

export default async function Execute() {
  let selectedText: string;
  try {
    selectedText = await getSelectedText();
  } catch {
    await showHUD("Raycast was unable to get the selected text.");
    return;
  }
  try {
    await transformAndPaste({
      selectedText,
      model: await resolveModel("execute"),
      sessionTitle: "Execute",
    });
  } catch (error) {
    await showHUD(displayError(error));
  }
}
