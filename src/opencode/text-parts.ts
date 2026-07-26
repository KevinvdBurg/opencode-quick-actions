export interface AssistantTextPart {
  id: string;
  messageID: string;
  text: string;
  synthetic?: boolean;
  ignored?: boolean;
}

export function isVisibleTextDelta(partType?: string): boolean {
  return partType === "text";
}

export function visibleAssistantText(parts: AssistantTextPart[], assistantID?: string): string {
  if (!assistantID) return "";

  return parts
    .filter((part) => part.messageID === assistantID && !part.synthetic && !part.ignored)
    .map((part) => part.text)
    .filter(Boolean)
    .join("\n\n")
    .trim();
}
