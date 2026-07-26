import { getPreferenceValues } from "@raycast/api";
import ResultView from "./common";

export default function Rewrite() {
  const preferences = getPreferenceValues<Preferences.Rewrite>();
  return (
    <ResultView
      systemPrompt={preferences.prompt_rewrite}
      modelScope="rewrite"
      commandTitle="Rewrite"
      toastTitle="Rewriting…"
    />
  );
}
