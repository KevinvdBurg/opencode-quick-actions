# OpenCode Quick Actions

Perform one-shot text actions in Raycast using the providers and subscriptions already configured in
[OpenCode](https://opencode.ai/).

## Setup

1. [Install OpenCode](https://opencode.ai/docs/).
2. Run `opencode auth login`.
3. Select OpenAI.
4. Select ChatGPT Plus/Pro.
5. Complete browser authentication.
6. Run `opencode models` and confirm that models are available.
7. Open OpenCode Quick Actions in Raycast.

Use **Check OpenCode Setup** if a command cannot connect. Users with a non-standard installation can set an
absolute OpenCode binary path in the extension preferences.

## Commands

- Summarize, Rewrite, Refine, and Custom Action transform selected text with configurable instructions.
- Preview sends selected text to OpenCode and shows the streamed response.
- Execute replaces selected text with the response.
- Transform and Transform Preview accept an instruction when launched.
- Choose Models provides dropdowns for the default and every quick-action command using connected OpenCode providers.
- Check OpenCode Setup reports installation, provider, and model status.

## Models

Use **Choose Models** to select models from dropdowns populated by OpenCode. Resolution order is:

1. Command-specific selection
2. Quick Actions default selection
3. OpenCode default

**Retry with OpenCode Default** bypasses all Raycast overrides for that attempt.

## Privacy and safety

- Raycast never stores an OpenAI API key or OpenCode login token.
- Selected text is sent to the provider selected through OpenCode.
- Quick-action sessions deny every OpenCode tool and disable automatic sharing.
- Sessions are deleted after each request unless **Keep OpenCode Sessions** is enabled.
- Failed and cancelled sessions are always deleted.
- Displayed cost is provider-reported; this extension never estimates API or subscription charges.

An optional loopback server URL can connect to an existing local `opencode serve` process. Non-local URLs are
rejected.

## Development

Requires macOS, Raycast, Node.js, and OpenCode 1.18.5 or newer.

```sh
npm ci
npm run dev
```

Before submitting changes:

```sh
npm test
npm run lint
npm run build
```

## Attribution

Based on Raycast's MIT-licensed
[ChatGPT Quick Actions extension at commit b2a479a7](https://github.com/raycast/extensions/tree/b2a479a7fea2d02da1217d8525f46c002d355c02/extensions/chatgpt-quick-actions/).
The original extension was maintained by alanzchen, kolacek.m, JonathanAquino, and drewbabel.
