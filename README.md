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

You can also add a word after the command:

```
/kanban-with-claude:kanban-with-claude add Fix the login button
/kanban-with-claude:kanban-with-claude sync
/kanban-with-claude:kanban-with-claude open
```

## Cards

Every card is a user story: Title, As a, I want to, So that. Three more fields are optional:
The Guardrails (what must not be touched or exposed), Done If (the checks that mean the task is
finished) and URL. Only the title is required.

**Generate Prompt** in the task window turns a card into a prompt you can paste into any AI
tool. It needs Title, As a, I want to, So that, The Guardrails and Done If, and tells you which
ones are still empty. Copy puts the prompt on your clipboard.

**Images.** Add screenshots to a card with Add images, by pasting, or by dropping them in. Each
image gets a tag like `[img1]` that you can mention in any field, and the generated prompt lists
the images by tag. Each image's Copy button puts it on your clipboard so you can paste it into an AI chat
next to the prompt. Claude Code can fetch the images from the board itself.

**Nothing typed is lost.** The task window saves a draft in your browser as you type. If it
closes by accident, reopen the card (or New task) and choose Restore. Cancel or Esc asks before
throwing away unsaved changes.

## Works best with Nate Herk's session handoff

The board gets synced at the end of each session. That fits well with the session handoff in
Nate Herk's [Cache Keeper](https://github.com/nateherkai/claude-code-mods) mod, which writes a
summary of the session so a fresh chat can carry on.

Install it:

```
/plugin marketplace add nateherkai/claude-code-mods
/plugin install cache-keeper@nateherk-mods
```

Then open a new chat, since mods load when a chat starts. Cache Keeper needs Claude Code 2.1.287
or later and mods turned on for your account. Anthropic is turning mods on gradually; run
`claude plugin test` in a terminal to check ("no hooks module to load" means they're on).

At the end of a session:

1. Type "session handoff".
2. Claude writes the handoff summary and syncs the board. The summary includes a QA board section
   listing the cards you need to move.
3. Copy the whole summary.
4. Type `/clear`.
5. Paste the summary as your first message.
6. Claude picks up where the last session stopped and checks the board again.

With Cache Keeper, the handoff button or `/handoff` writes the summary, clears the chat and pastes
the summary in for you.

## Nice to have: Nate's Token Dashboard

[Token Dashboard](https://github.com/nateherkai/token-dashboard) reads the session files Claude
Code saves on your computer and shows where your tokens go: cost per prompt, the tools and files
that use the most, and how projects compare. It runs locally and needs Python 3.8 or newer.

```
git clone https://github.com/nateherkai/token-dashboard.git
cd token-dashboard
python3 cli.py dashboard
```

On Windows, use `py -3` instead of `python3`. It opens at http://127.0.0.1:8080.

## Get updates

```
/plugin marketplace update kanban-with-claude
```

To update automatically, open `/plugin`, go to **Marketplaces**, select `kanban-with-claude` and
turn on auto-update. Your boards and their tasks aren't touched by an update. Claude offers to
upgrade existing boards when the board template changes.

A new release arrives only when the plugin's version number goes up (it starts at 1.0.0), so you
won't receive unfinished work.

## Where things live

- `.claude/kanban.json` in each project: that project's board link. Commit it.
- `~/.claude/kanban-with-claude/boards.json`: your list of boards, kept outside the plugin so
  updates don't touch it.

## Requirements

A claude.ai account with artifacts, plus Node.js, which runs the helper scripts.
