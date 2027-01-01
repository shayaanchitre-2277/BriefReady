# Local release checks

Run npm test and node workspace-test.js with the Playwright Chromium browser installed. The workspace check uses synthetic identities and intercepted Firebase calls. It checks the UI, not the production security rules.

Before inviting teammates, verify these cases in Firebase Rules Playground using synthetic UIDs and an empty test workspace. For create use owner equal to the test UID, members an empty map and body the string "[]".

1. Anonymous get and list must fail. Signed-in create with a different owner must fail.
2. The owner can create the empty workspace, get it, add members and delete it.
3. A viewer can get it but cannot edit it. An editor can edit body only. Neither can change owner, grant membership or delete.
4. A removed UID and an unrelated UID cannot read it. Members cannot list all workspaces.
5. A private backup remains inaccessible to the other account even when they share a workspace.

Use two synthetic browser accounts after publishing the rules. Copy the ID before closing. Confirm that editing different lines merges and competing edits give a warning. Check shared-device mode with a fresh browser profile. Sign out after sync. Verify private backup restore on another device. Delete only test records. Do not reset, migrate or import the existing project library.
