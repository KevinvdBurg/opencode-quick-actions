import { Action, ActionPanel, Detail, Form, Icon, LocalStorage, popToRoot, showHUD } from "@raycast/api";
import { usePromise } from "@raycast/utils";
import { getOpenCodeRuntime, QUICK_ACTION_DIRECTORY } from "./opencode/client";
import { displayError } from "./opencode/errors";
import { MODEL_SCOPES, STORED_MODEL_KEY, modelStorageKey, type ModelScope } from "./opencode/generate-text";

const INHERIT = "__inherit__";
const SCOPE_TITLES: Record<ModelScope, string> = {
  summarize: "Summarize",
  rewrite: "Rewrite",
  refine: "Refine",
  custom: "Custom Action",
  execute: "Execute",
  preview: "Preview",
  transform: "Transform",
  "transform-preview": "Transform Preview",
};

interface ModelChoice {
  id: string;
  provider: string;
  name: string;
}

type ModelSettings = Record<"default" | ModelScope, string>;

async function loadModels(): Promise<{ models: ModelChoice[]; settings: ModelSettings }> {
  const { client } = await getOpenCodeRuntime();
  const result = await client.provider.list({ directory: QUICK_ACTION_DIRECTORY });
  if (result.error) throw result.error;
  const connected = new Set(result.data?.connected ?? []);
  const models = (result.data?.all ?? [])
    .filter((provider) => connected.has(provider.id))
    .flatMap((provider) =>
      Object.entries(provider.models).map(([id, model]) => ({
        id: `${provider.id}/${id}`,
        provider: provider.name,
        name: model.name ?? id,
      })),
    )
    .sort((a, b) => a.provider.localeCompare(b.provider) || a.name.localeCompare(b.name));
  const scopes = ["default", ...MODEL_SCOPES] as const;
  const values = await Promise.all(
    scopes.map((scope) =>
      LocalStorage.getItem<string>(scope === "default" ? STORED_MODEL_KEY : modelStorageKey(scope)),
    ),
  );
  return {
    models,
    settings: Object.fromEntries(scopes.map((scope, index) => [scope, values[index] ?? INHERIT])) as ModelSettings,
  };
}

async function save(values: ModelSettings) {
  await Promise.all(
    (["default", ...MODEL_SCOPES] as const).map((scope) => {
      const key = scope === "default" ? STORED_MODEL_KEY : modelStorageKey(scope);
      return values[scope] === INHERIT ? LocalStorage.removeItem(key) : LocalStorage.setItem(key, values[scope]);
    }),
  );
  await showHUD("OpenCode model selections saved.");
  await popToRoot();
}

export default function ChooseDefaultModel() {
  const { data, error, isLoading, revalidate } = usePromise(loadModels);
  if (error) {
    return (
      <Detail
        markdown={`# Unable to Load Models\n\n${displayError(error)}`}
        actions={
          <ActionPanel>
            <Action title="Try Again" icon={Icon.ArrowClockwise} onAction={revalidate} />
          </ActionPanel>
        }
      />
    );
  }

  return (
    <Form
      isLoading={isLoading}
      actions={
        <ActionPanel>
          <Action.SubmitForm title="Save Model Selections" icon={Icon.CheckCircle} onSubmit={save} />
        </ActionPanel>
      }
    >
      <Form.Description text="Choose models from your connected OpenCode providers. Command selections override the default." />
      {data ? (
        <>
          <Form.Dropdown id="default" title="Default Model" defaultValue={data.settings.default}>
            <Form.Dropdown.Item value={INHERIT} title="Use OpenCode Default" />
            {data.models.map((model) => (
              <Form.Dropdown.Item
                key={`default-${model.id}`}
                value={model.id}
                title={`${model.provider} — ${model.name}`}
              />
            ))}
          </Form.Dropdown>
          <Form.Separator />
          {MODEL_SCOPES.map((scope) => (
            <Form.Dropdown key={scope} id={scope} title={SCOPE_TITLES[scope]} defaultValue={data.settings[scope]}>
              <Form.Dropdown.Item value={INHERIT} title="Use Default Model" />
              {data.models.map((model) => (
                <Form.Dropdown.Item
                  key={`${scope}-${model.id}`}
                  value={model.id}
                  title={`${model.provider} — ${model.name}`}
                />
              ))}
            </Form.Dropdown>
          ))}
        </>
      ) : null}
    </Form>
  );
}
