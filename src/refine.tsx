import { getPreferenceValues } from "@raycast/api";
import ResultView from "./common";

export default function Refine() {
  const preferences = getPreferenceValues<Preferences.Refine>();
  return (
    <ResultView
      systemPrompt={preferences.prompt_refine}
      modelScope="refine"
      commandTitle="Refine"
      toastTitle="Refining…"
    />
  );
}
