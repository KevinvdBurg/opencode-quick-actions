# OpenCode Quick Actions Changelog

## [Initial Version]

- Added eight streaming text quick actions backed by the local OpenCode SDK.
- Added provider/model overrides, ephemeral sessions, setup diagnostics, and a model chooser.
- Added optional local-server, SideNote, and session-retention preferences.
- Disabled tools and automatic session sharing for every quick action.
- Added dynamic dropdown selectors for the default and each command model.
- Excluded reasoning deltas, synthetic/ignored parts, and prior assistant messages from quick-action results.
- Captured selected text before feedback UI and reused it safely across retries.
- Added an optional original-text field to the result sidebar.
