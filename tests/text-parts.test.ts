import assert from "node:assert/strict";
import test from "node:test";
import { isVisibleTextDelta, visibleAssistantText } from "../src/opencode/text-parts.ts";

test("does not treat reasoning deltas as answer text", () => {
  assert.equal(isVisibleTextDelta(undefined), false);
  assert.equal(isVisibleTextDelta("reasoning"), false);
  assert.equal(isVisibleTextDelta("text"), true);
});

test("returns only visible text from the final assistant message", () => {
  const text = visibleAssistantText(
    [
      {
        id: "old",
        messageID: "assistant-1",
        text: "An earlier assistant response",
      },
      {
        id: "thinking",
        messageID: "assistant-2",
        text: "Correcting user text\nI’m looking at the user’s text and considering the correction.",
        synthetic: true,
      },
      {
        id: "ignored",
        messageID: "assistant-2",
        text: "Internal text that should not be displayed",
        ignored: true,
      },
      {
        id: "answer",
        messageID: "assistant-2",
        text: "make my oneshot introduction better",
      },
    ],
    "assistant-2",
  );

  assert.equal(text, "make my oneshot introduction better");
});

test("preserves multiple visible answer parts in order", () => {
  assert.equal(
    visibleAssistantText(
      [
        { id: "first", messageID: "assistant", text: "First" },
        { id: "second", messageID: "assistant", text: "Second" },
      ],
      "assistant",
    ),
    "First\n\nSecond",
  );
});
