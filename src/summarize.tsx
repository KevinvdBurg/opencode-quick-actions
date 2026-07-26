import { getPreferenceValues } from "@raycast/api";
import ResultView from "./common";

export default function Summarize() {
  const preferences = getPreferenceValues<Preferences.Summarize>();
  return (
    <ResultView
      systemPrompt={preferences.prompt_summarize}
      modelScope="summarize"
      commandTitle="Summarize"
      toastTitle="Summarizing…"
    />
  );
}
