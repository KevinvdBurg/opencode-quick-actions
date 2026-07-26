import { accessSync, constants, mkdirSync } from "node:fs";
import { delimiter, dirname, isAbsolute, basename, join } from "node:path";
import { execFileSync } from "node:child_process";
import { environment, getPreferenceValues } from "@raycast/api";
import { createOpencode, createOpencodeClient, type OpencodeClient } from "@opencode-ai/sdk/v2";
import { QUICK_ACTIONS_CONFIG } from "./config";
import { OpenCodeQuickActionError } from "./errors";

export interface OpenCodeRuntime {
  client: OpencodeClient;
  managed: boolean;
}

export const QUICK_ACTION_DIRECTORY = environment.supportPath;

let runtime: (OpenCodeRuntime & { close?: () => void }) | undefined;
let initializing: Promise<OpenCodeRuntime> | undefined;

process.once("exit", () => runtime?.close?.());

function isExecutable(path: string): boolean {
  try {
    accessSync(path, constants.X_OK);
    return true;
  } catch {
    return false;
  }
}

function interactiveShellPath(): string {
  try {
    const shell = process.env.SHELL && isAbsolute(process.env.SHELL) ? process.env.SHELL : "/bin/zsh";
    return execFileSync(shell, ["-ilc", 'printf %s "$PATH"'], { encoding: "utf8", timeout: 5_000 }).trim();
  } catch {
    return "";
  }
}

function candidatePath(): string {
  const parts = [interactiveShellPath(), process.env.PATH, "/opt/homebrew/bin", "/usr/local/bin"]
    .filter(Boolean)
    .flatMap((value) => value!.split(delimiter))
    .filter((value, index, values) => value && values.indexOf(value) === index);
  return parts.join(delimiter);
}

export function resolveOpenCodeBinary(): string {
  const configured = getPreferenceValues<Preferences>().opencodeBinary?.trim();
  if (configured) {
    if (!isAbsolute(configured) || basename(configured) !== "opencode" || !isExecutable(configured)) {
      throw new OpenCodeQuickActionError(
        "NOT_INSTALLED",
        "The configured OpenCode binary must be an executable absolute path ending in opencode.",
      );
    }
    process.env.PATH = [dirname(configured), candidatePath()].join(delimiter);
    return configured;
  }

  process.env.PATH = candidatePath();
  for (const directory of process.env.PATH.split(delimiter)) {
    const path = join(directory, "opencode");
    if (isExecutable(path)) return path;
  }
  throw new OpenCodeQuickActionError("NOT_INSTALLED", "OpenCode is not installed.");
}

export function validateServerUrl(value: string): string {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new OpenCodeQuickActionError("SERVER_UNAVAILABLE", "The OpenCode server URL is invalid.");
  }
  const loopback = ["localhost", "127.0.0.1", "[::1]", "::1"].includes(url.hostname);
  if (!["http:", "https:"].includes(url.protocol) || !loopback || url.username || url.password) {
    throw new OpenCodeQuickActionError(
      "SERVER_UNAVAILABLE",
      "The OpenCode server URL must be an unauthenticated loopback HTTP(S) URL.",
    );
  }
  return url.toString().replace(/\/$/, "");
}

async function initialize(): Promise<OpenCodeRuntime> {
  const serverUrl = getPreferenceValues<Preferences>().serverUrl?.trim();
  if (serverUrl) {
    const client = createOpencodeClient({ baseUrl: validateServerUrl(serverUrl) });
    const health = await client.global.health();
    if (health.error) {
      throw new OpenCodeQuickActionError("SERVER_UNAVAILABLE", "The configured OpenCode server is unavailable.");
    }
    runtime = { client, managed: false };
    return runtime;
  }

  const binary = resolveOpenCodeBinary();
  const version = getOpenCodeVersion(binary);
  const major = Number(version.split(".")[0]);
  if (!isSupportedVersion(version) && major <= 1) {
    throw new OpenCodeQuickActionError(
      "UNSUPPORTED_VERSION",
      `OpenCode ${version} is unsupported. Install OpenCode 1.18.5 or newer.`,
    );
  }
  mkdirSync(QUICK_ACTION_DIRECTORY, { recursive: true });
  const instance = await createOpencode({ port: 0, timeout: 10_000, config: QUICK_ACTIONS_CONFIG });
  runtime = {
    client: instance.client,
    managed: true,
    close: () => instance.server.close(),
  };
  return runtime;
}

export async function getOpenCodeRuntime(): Promise<OpenCodeRuntime> {
  if (runtime) return runtime;
  initializing ??= initialize().catch((error) => {
    initializing = undefined;
    throw error;
  });
  return initializing;
}

export function getOpenCodeVersion(binary: string): string {
  return execFileSync(binary, ["--version"], { encoding: "utf8", timeout: 5_000 }).trim();
}

export function isSupportedVersion(version: string): boolean {
  const match = version.match(/^(\d+)\.(\d+)\.(\d+)/);
  if (!match) return false;
  const [, major, minor, patch] = match.map(Number);
  return major === 1 && (minor > 18 || (minor === 18 && patch >= 5));
}
