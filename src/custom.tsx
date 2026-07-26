import { getPreferenceValues } from "@raycast/api";
import ResultView from "./common";

export default function CustomAction() {
  const preferences = getPreferenceValues<Preferences.Custom>();
  return (
    <ResultView
      systemPrompt={preferences.prompt_custom}
      modelScope="custom"
      commandTitle="Custom Action"
      toastTitle="Thinking…"
    />
  );
}
