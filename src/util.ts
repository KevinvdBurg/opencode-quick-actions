import { closeMainWindow } from "@raycast/api";
import { runAppleScript } from "run-applescript";

function appleScriptString(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

export function shellQuote(value: string): string {
  return `'${value.replace(/'/g, "'\\''")}'`;
}

export async function sendToSideNote(content: string): Promise<void> {
  await closeMainWindow();
  await runAppleScript(`
    tell application "SideNotes"
      set targetFolder to first folder
      make new note in targetFolder with properties {text:"${appleScriptString(content.trim())}"}
    end tell
  `);
}

export async function openAuthenticationInTerminal(binary: string): Promise<void> {
  await runAppleScript(`
    tell application "Terminal"
      activate
      do script "${appleScriptString(`${shellQuote(binary)} auth login`)}"
    end tell
  `);
}
