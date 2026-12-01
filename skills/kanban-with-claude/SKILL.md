---
name: kanban-with-claude
description: Kanban with Claude. Creates and maintains a project's kanban board (Backlog, To do, Ongoing, On hold, Pending, Done, Cancelled) as a claude.ai artifact the user drags cards around on. Claude seeds it with real tasks and keeps it in sync with what each session actually did. Use it for /kanban-with-claude, when the user asks for a kanban, task board, QA board or feedback tracker for the current project, or wants to add, move or review tasks on it. Also use it during every session handover, wrap-up or "pick up from the handoff" in a project that has a board, so the board is reconciled and the user is told which cards to update.
argument-hint: "[sync | add <task> | upgrade | open]"
---

# Kanban with Claude

One board per project: a private claude.ai artifact where the user keeps QA feedback,
adjustments and tasks. The user moves cards by hand. Claude reads the board at handovers
and reconciles it with the session.

**The session is the source of truth.** The board is the user's view and can lag behind.
When the board and the session disagree, Claude flags the card and tells the user what to
change. It doesn't silently overwrite the user's edits.

Files in this skill (paths relative to this SKILL.md):
- `assets/board.html`: the page template, with `{{BOARD_TITLE}}`, `{{BOARD_SUBTITLE}}` and
  `{{REF_PREFIX}}` placeholders and a `template-version` meta tag
- `scripts/render-board.mjs`: fills the template for one project
- `scripts/build-seed.mjs`: turns a task list into documents and an ArtifactData batch, using real timestamps
- `references/data-model.md`: task fields, sync states and how to write each case. Read it before any write.

The board registry lives outside the skill, at `~/.claude/kanban-with-claude/boards.json` (on Windows,
`%USERPROFILE%\.claude\kanban-with-claude\boards.json`). It lists every board this user has made
(project, path, URL, prefix, template version). It stays out of the skill folder because the skill is
shared as a plugin and updates replace that folder. Create the file as `[]` if it doesn't exist.

## Pick the mode from the arguments

| Invocation | Mode |
|---|---|
| `/kanban-with-claude` with no board yet for this project | **Create** |
| `/kanban-with-claude` when the project already has a board | **Open**, then offer **Sync** |
| `/kanban-with-claude sync`, or any session handover or wrap-up | **Sync** |
| `/kanban-with-claude add <text>` | **Add** |
| `/kanban-with-claude upgrade` | **Upgrade** |

**Finding this project's board:** look in these places, in order:
1. `.claude/kanban.json` in the project root. This is the canonical link.
2. A `kanban-board` project memory.
3. An entry in the registry (`~/.claude/kanban-with-claude/boards.json`) whose `path` matches the working directory.
4. `Artifact action:"list"`, looking for a title ending in "QA Board" or "Board" that
   matches the project. Ask before you assume this one is right.

If a board exists, never create a second one. If the places disagree, `.claude/kanban.json`
wins; fix the others.

## The link is permanent

Each project's board keeps one URL for its whole life. Other tools rely on it, such as a
launcher button, the README and teammates' bookmarks.
- Never delete the board artifact, and never create a replacement.
- Every later publish (upgrades, fixes, renames) goes to the same `url`.
- A rename changes only `<title>`, never the URL.
- If the board is ever lost, ask the user before making a new one. Then update
  `.claude/kanban.json`, the memory and the registry together.

`.claude/kanban.json` is committed with the project, so the link survives new machines and
new sessions:
```json
{ "title": "Acme QA Board", "prefix": "ACME", "url": "https://claude.ai/artifact/…",
  "managedBy": "kanban-with-claude skill. Keep this URL: republish to it, never delete it or create a new board." }
```
If the project has a local control panel, launcher or dev dashboard, offer a "QA board"
button that reads `url` from this file each time it's clicked. Reading it at click time
means the button keeps working without changes to the button.

## Create

1. **Name it.** Get the project name from the README heading, `APP_NAME` in `.env`,
   `package.json` or `composer.json` `name`, or the folder name. Use:
   - title: `<Short project name> QA Board` (2-4 words; the user can rename it)
   - subtitle: `<Full project name> · feedback, fixes and tasks`
   - prefix: 2-5 capital letters from the project's initials (VMA for Vendo Machine Automations)

   If the user named it, use their name.
2. **Render the page.** `node <skill>/scripts/render-board.mjs --title ... --subtitle ... --prefix ... --out <scratchpad>/<slug>-board.html`
3. **Publish it.** Use the Artifact tool:
   - Run the `quickstart` call the Artifact tool requires for a new artifact first (intent "other", `design_systems: false`).
   - The template already follows the page contract, so don't redesign it.
   - Publish the rendered file with `capabilities: {"db": {}, "user": {}, "assets": {}}`, `icon: "kanban"`, and a one-sentence description. `assets` stores the images people add to cards.
4. **Seed it with real work only.** Collect tasks the session actually knows about:
   - open items from a handoff
   - TODOs the user mentioned
   - uncommitted or unpushed work from `git status`
   - known bugs, and work finished this session (as Done)

   Don't invent example tasks. If nothing is known, leave the board empty; the page has an empty state.

   Then:
   - Write the list to `<scratchpad>/kanban-seed/tasks.json` in the format at the top of `build-seed.mjs`,
     each task as a user story (`asA`, `description` as "I want to", `soThat`).
   - Run `node build-seed.mjs <tasks.json> <scratchpad>/kanban-seed`.
   - Send `batch.json`'s entries as one `ArtifactData` `batch` call.
5. **Check once.** `ArtifactData list` on `tasks` with `limit: 3`, to confirm the documents
   landed and the timestamps aren't in the future.
6. **Register it**, so later sessions and other projects can find it:
   - Write `.claude/kanban.json` in the project root (format above), and tell the user to
     commit it. Check that `.gitignore` doesn't exclude it.
   - Add an entry to the registry, `~/.claude/kanban-with-claude/boards.json`.
   - Save a project memory named `kanban-board` with the URL, title and prefix, and a note
     that handovers must run this skill's Sync mode. Add its line to MEMORY.md.
     If the memory system isn't available, tell the user to keep the link.
7. **Report.** Give the URL, the cards per column, and one line on how the sync flags work.

## Sync (every handover, and on request)

1. Read the whole board: `ArtifactData list` on `tasks` (page through with `cursor`), and `get meta/handoff`.
2. List what the session actually did and learned: commits, finished work, new bugs,
   decisions, and anything still blocked.
3. Compare each card with the session, and write as `references/data-model.md` describes:
   - **Changed since check** (user edited or added it): treat it as new feedback or a new task.
     Include it in the handoff. If it's correct, set `syncedAt`.
   - **Wrong, and the user last touched it**: set `drift` with a short note and
     `suggestStatus`. Don't move it yourself.
   - **Wrong, and only Claude has touched it**: correct it directly.
   - **Right**: set `syncedAt` to now.
   - **Work the session did that has no card**: add a card.
4. Update `meta/handoff` with `checkedAt: now` and a one-line summary.
5. Report a short "QA board" section in your reply or in the handoff:
   - **Cards you need to update:** each one as `<REF> title: from → to, why`. These are the drift cards; the board shows them in red.
   - **Your changes I picked up:** cards the user edited since the last check, and what they mean for the next session.
   - **Updated by Claude:** cards Claude added or corrected.

   If nothing needs the user, say "Board is in sync."

Use the machine clock for every timestamp (`node -e "console.log(new Date().toISOString())"`).
A hand-typed time can land in the future. Then the user's next edits look older than
Claude's check, and they won't be flagged.

## Add

Create one card from the user's text, written as a user story: a short `title`, `asA` (a
specific role, not "user"), `description` (shown as "I want to": the goal, not the
implementation) and `soThat` (the benefit). Add `guardrails`, `doneIf` and `url` when the user
gave them or the context makes them clear. If the text doesn't make the role or the benefit
clear, infer them from the project and say what you assumed. Cards added during Create or
Sync follow the same format. Default to Backlog, or To do if they gave a priority.
Use the next `ref`, `lastEditBy: "claude"`, and `syncedAt = updatedAt = now`.
Confirm it with its ref (e.g. "Added VMA-21 to To do, High").

## Open

`Artifact action:"open"` with the board URL. Then give a two-line status: cards per column,
and how many are out of date or changed since the last check.

## Upgrade (rolling template improvements out to existing boards)

The template improves over time. When `assets/board.html` changes, bump its `template-version`.

To upgrade a board:
1. Read it with `Artifact action:"read"` on its URL.
2. Re-render it with that board's own title, subtitle and prefix (take them from the page you read).
3. Publish to the same `url`. Leave out `capabilities` so the stored declaration carries over,
   except when the read shows the board lacks one the template needs. A board below v5 has no
   `assets`, so pass the full set once: `{"db": {}, "user": {}, "assets": {}}`, restating any
   `db` rules the read showed.
4. Update `templateVersion` in the registry.

Task data lives in the database, so it survives a republish untouched. If a change needs new
or renamed fields, migrate existing documents in one pinned batch and record the change in
`references/data-model.md`.

## Refining this skill

This skill is shared as a plugin from its maintainer's repo. Only edit it when the working
directory is that repo (it has `.claude-plugin/marketplace.json`). If the skill is running from
the plugin cache (`~/.claude/plugins/`), edits would be lost at the next update: suggest the
change to the maintainer instead.

The maintainer asked for this skill to grow with use. When they ask for a change to the board,
like a new column, field or filter, or different sync behaviour:
1. Edit `assets/board.html` (and the data model and scripts if needed).
2. Bump `template-version`.
3. Add a line to the changelog below.
4. Offer to upgrade the boards listed in the registry.

**Releasing to plugin users.** Installed copies update only when `version` in
`.claude-plugin/plugin.json` goes up, so pushing to main on its own releases nothing. When a change
is ready for users, bump it in the same commit (semver: patch for fixes and wording, minor for new
features or template versions, major for changes that break existing boards or the data model).
Ask the maintainer before bumping, and never bump for work in progress.

Keep column ids stable: renaming one strands the cards whose `status` uses the old id.

Keep the page's behaviour as it is unless the user asks for a change:
- Cards drag with mouse, pen and touch (press and hold on touch).
- The To do column sorts by priority, and clicking a card's priority tag cycles it.
- Deleting asks for confirmation inside the page, because `confirm()` is blocked in artifacts.
- "Only not in sync" is a per-viewer filter kept in localStorage.
- Cards are user stories: Title, As a, I want to, So that, The Guardrails, Done If, URL, then
  Column and Priority. Only Title is required. The card shows "As a <role>" above the goal.
- "Generate Prompt" (left of the dialog's buttons) merges the card into an AI prompt in a
  read-only box with a Copy button. It needs Title, As a, I want to, So that, The Guardrails and
  Done If, and names whichever are empty instead. URL is added when present. The prompt is not
  saved to the database and updates as the fields change. When the card has images, the prompt
  lists them by tag with their asset ids.
- The task dialog autosaves a draft to the viewer's browser as they type, for new and existing
  cards. Reopening offers Restore or Discard draft. Cancel or Esc with unsaved changes asks
  "Discard changes?" inside the page. Save works as it always did and clears the draft.
- Cards hold up to 10 images (PNG, JPEG, GIF, WebP, 10 MB each), added by button, paste or drop.
  Only people who can edit the board can add them. Each image gets a fixed tag (`[img1]`…) to
  mention in any field, plus Insert, Copy (as PNG, for pasting into an AI chat) and Remove.
  Removed or discarded images are deleted only after Save or Discard, never on load.

## Changelog

- v1 (2026-11-19): First version, from the Vendo QA Board.
  - Seven columns, priorities, pointer drag and drop, per-card history.
  - Sync states: out of date, changed since check, in sync.
  - A handover timestamp in the header.
- v1.1 (2026-11-19): Permanent links. Skill-only change; the template is unchanged.
  - `.claude/kanban.json` in each project is the canonical board link.
  - Boards are never deleted or replaced.
  - Offer a "QA board" launcher button that reads the link at click time. Vendo Control has the first one.
- v2 (2026-11-22): User story cards. Template version 2.
  - New fields `asA` ("As a", a text field) and `soThat` ("So that", a text area), each with a guiding placeholder.
  - `description` is now labelled "I want to". The stored field keeps its name, so existing cards keep their text.
  - Columns, priority, drag and drop and sync behaviour are unchanged. No data migration is needed.
- v2.1 (2026-11-28): Shared as a Claude Code plugin. Skill-only change; the template is unchanged.
  - The registry moved to `~/.claude/kanban-with-claude/boards.json`, so updates don't wipe it.
  - Skill edits happen only in the maintainer's repo.
- v3 (2026-12-01): Guardrails, done checks and a link. Template version 3.
  - New optional fields after "So that": `guardrails` ("The Guardrails"), `doneIf` ("Done If") and `url` ("URL"), each with a guiding placeholder.
  - Only the title is required. Claude respects a card's guardrails and moves it to Done only when every Done If check has passed.
  - Columns, priority, drag and drop and sync behaviour are unchanged. No data migration is needed; older cards simply have the fields empty.
- v4 (2026-12-01): Generate Prompt. Template version 4.
  - A "Generate Prompt" button on the left of the task dialog's button row turns the card into a structured prompt for any AI tool: task, user story, link, guardrails, a Done If checklist and how to work.
  - The prompt appears in a read-only box with a Copy button. If a needed field is empty, the dialog says which ones and highlights them.
  - Nothing new is stored. No data migration is needed.
- v5 (2026-12-01): Drafts and images. Template version 5.
  - The task dialog autosaves a draft in the browser, and closing with unsaved changes asks first.
  - Cards take multiple images, mentioned as `[img1]` in any field and listed in Generate Prompt.
    Each image has a Copy button for pasting into an AI chat.
  - Boards need the `assets` capability, so upgrading from v4 passes capabilities once.
    New optional field `images`; no migration needed.
- Plugin 1.0.0 (2026-12-01): Deliberate releases. Skill-only change; the template is unchanged.
  - `plugin.json` now has a `version`. Users get an update only when it is bumped, not on every push.
- Plugin 1.1.0 (2026-12-01): First versioned release. Ships template v5 (drafts and images).
