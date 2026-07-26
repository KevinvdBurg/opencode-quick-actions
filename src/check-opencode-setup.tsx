import {
  Action,
  ActionPanel,
  Icon,
  List,
  Toast,
  getPreferenceValues,
  openExtensionPreferences,
  showToast,
} from "@raycast/api";
import { usePromise } from "@raycast/utils";
import {
  getOpenCodeRuntime,
  getOpenCodeVersion,
  isSupportedVersion,
  QUICK_ACTION_DIRECTORY,
  resolveOpenCodeBinary,
} from "./opencode/client";
import { displayError } from "./opencode/errors";
import { parseModel, resolveModel } from "./opencode/generate-text";
import { openAuthenticationInTerminal } from "./util";

type CheckStyle = "success" | "warning" | "failure";

interface SetupCheck {
  title: string;
  detail: string;
  style: CheckStyle;
}

interface SetupResult {
  checks: SetupCheck[];
  diagnostic: string;
  binary?: string;
}

function iconFor(style: CheckStyle): { source: Icon; tintColor: string } {
  if (style === "success") return { source: Icon.CheckCircle, tintColor: "#32D74B" };
  if (style === "warning") return { source: Icon.ExclamationMark, tintColor: "#FFD60A" };
  return { source: Icon.XMarkCircle, tintColor: "#FF453A" };
}

async function checkSetup(): Promise<SetupResult> {
  const preferences = getPreferenceValues<Preferences>();
  const checks: SetupCheck[] = [];
  let binary: string | undefined;
  let version: string | undefined;
  let connected: string[] = [];
  let effectiveModel: string | undefined;
  let failure: string | undefined;

  try {
    if (preferences.serverUrl?.trim()) {
      checks.push({ title: "OpenCode Runtime", detail: "Using configured local server", style: "success" });
      checks.push({ title: "OpenCode Version", detail: "Managed by configured server", style: "warning" });
    } else {
      binary = resolveOpenCodeBinary();
      checks.push({ title: "OpenCode Installed", detail: binary, style: "success" });
      version = getOpenCodeVersion(binary);
      const major = Number(version.split(".")[0]);
      checks.push({
        title: "OpenCode Version",
        detail: version,
        style: isSupportedVersion(version) ? "success" : major > 1 ? "warning" : "failure",
      });
    }

    const { client } = await getOpenCodeRuntime();
    const providers = await client.provider.list({ directory: QUICK_ACTION_DIRECTORY });
    if (providers.error) throw providers.error;
    connected = providers.data?.connected ?? [];
    checks.push({
      title: "Provider Connected",
      detail: connected.length ? connected.join(", ") : "No authenticated provider",
      style: connected.length ? "success" : "failure",
    });

    effectiveModel = await resolveModel();
    const configured = await client.config.get({ directory: QUICK_ACTION_DIRECTORY });
    if (configured.error) throw configured.error;
    effectiveModel ??= configured.data?.model;
    if (!effectiveModel && connected.length) {
      effectiveModel = providers.data?.default[connected[0]];
      if (effectiveModel) effectiveModel = `${connected[0]}/${effectiveModel}`;
    }

    let modelAvailable = false;
    if (effectiveModel) {
      const parsed = parseModel(effectiveModel);
      const provider = providers.data?.all.find((item) => item.id === parsed?.providerID);
      modelAvailable = Boolean(provider && parsed?.modelID in provider.models);
    }
    checks.push({
      title: "Default Model Available",
      detail: effectiveModel ?? "No default model",
      style: modelAvailable ? "success" : "failure",
    });
  } catch (error) {
    failure = displayError(error);
    if (!checks.length) checks.push({ title: "OpenCode Installed", detail: failure, style: "failure" });
  }

  return {
    checks,
    binary,
    diagnostic: JSON.stringify(
      {
        extension: "opencode-quick-actions",
        connection: preferences.serverUrl?.trim() ? "local-server" : "managed",
        binary,
        version,
        connectedProviders: connected,
        effectiveModel,
        error: failure,
      },
      null,
      2,
    ),
  };
}

export default function CheckOpenCodeSetup() {
  const { data, isLoading, revalidate } = usePromise(checkSetup);

  async function authenticate() {
    try {
      const binary = data?.binary ?? resolveOpenCodeBinary();
      await openAuthenticationInTerminal(binary);
    } catch (error) {
      await showToast({ style: Toast.Style.Failure, title: displayError(error) });
    }
  }

  return (
    <List isLoading={isLoading}>
      {(data?.checks ?? []).map((check) => (
        <List.Item
          key={check.title}
          title={check.title}
          subtitle={check.detail}
          icon={iconFor(check.style)}
          actions={
            <ActionPanel>
              <Action title="Run Checks Again" icon={Icon.ArrowClockwise} onAction={revalidate} />
              <Action.OpenInBrowser title="Open Installation Instructions" url="https://opencode.ai/docs/" />
              <Action title="Run Authentication in Terminal" icon={Icon.Terminal} onAction={authenticate} />
              <Action.CopyToClipboard title="Copy Diagnostic Information" content={data?.diagnostic ?? ""} />
              <Action title="Open Extension Preferences" icon={Icon.Gear} onAction={() => openExtensionPreferences()} />
            </ActionPanel>
          }
        />
      ))}
    </List>
  );
}
