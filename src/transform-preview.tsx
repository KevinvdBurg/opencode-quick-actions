import { type LaunchProps } from "@raycast/api";
import ResultView from "./common";

export default function TransformPreview(props: LaunchProps<{ arguments: Arguments.TransformPreview }>) {
  return (
    <ResultView
      systemPrompt={props.arguments.prompt}
      modelScope="transform-preview"
      commandTitle="Transform"
      toastTitle="Transforming…"
    />
  );
}
