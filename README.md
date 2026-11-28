# Kanban with Claude

A Claude Code plugin that gives each project a kanban board. The board is a private claude.ai
artifact where you drag cards between Backlog, To do, Ongoing, On hold, Pending, Done and
Cancelled. Claude seeds it with real tasks and reconciles it with what each session actually did.

## Install

In Claude Code:

```
/plugin marketplace add markdave27/kanban-with-claude
/plugin install kanban-with-claude@kanban-with-claude
```

Then, in any project, ask Claude for "a kanban board for this project" or run
`/kanban-with-claude:kanban-with-claude`.

## Get updates

```
/plugin marketplace update kanban-with-claude
```

To update automatically, open `/plugin`, go to **Marketplaces**, select `kanban-with-claude` and
turn on auto-update. Your boards and their tasks aren't touched by an update. Claude offers to
upgrade existing boards when the board template changes.

## Where things live

- `.claude/kanban.json` in each project: that project's board link. Commit it.
- `~/.claude/kanban-with-claude/boards.json`: your list of boards, kept outside the plugin so
  updates don't touch it.

## Requirements

A claude.ai account with artifacts, plus Node.js, which runs the helper scripts.
