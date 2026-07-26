import ResultView from "./common";

export default function Preview() {
  return (
    <ResultView
      systemPrompt="Respond helpfully to the supplied text."
      modelScope="preview"
      commandTitle="Preview"
      toastTitle="Thinking…"
    />
  );
}
