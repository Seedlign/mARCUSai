---
name: tickets
description: Turn this project's PRD into GitHub issues on the team's GitHub Project board, link the ones that wait for each other, draw them as a map, and report progress. Use when the user types /tickets, or asks to create, file, update, check or visualize tickets, or to set up a Kanban board.
argument-hint: "[board | create <PRD or idea> | map | status]"
---

# /tickets

Plain GitHub only: the `gh` command, issues, and one Project board.

**Columns:** Backlog (gray), In Progress (yellow), In Review (purple), Blocked (red), Done (green).
**Fields:** Priority, Hours, Week, Start date, Target date.
**Script:** `board.py`, next to this file. It makes the board, links tickets and draws the map. `python board.py -h` shows how.

## Before anything

1. `gh auth status` must list the `project` scope. If it's missing, ask the user to run `gh auth refresh -s project`.
2. Repo: read it from `git remote get-url origin`. Board: `gh project list --owner <owner>`, matched by the repo's name. If there's none, offer to make one (see `board`).

## board

A Kanban board on GitHub Projects. Only after the user says yes, because it goes on their GitHub account. It starts private.

1. `python board.py new --owner <owner> --repo <owner>/<repo> --title "<name>" --weeks "Week 1 (<dates>),Week 2 (<dates>),Buffer (<dates>)"`. This makes the five columns with their colours, the Kanban view and the fields, and links the board to the repo. It stops if a board with that name exists. If it fails halfway, look at the half-made board and ask before deleting it.
2. Make the area labels and version milestones that the tickets will use.
3. Teammates need access to both the repo and the board. They are separate.
4. Reply with the link to the board.

## create

1. Read the PRD. Each row of its layer plan is a ticket. So is each piece of data, testing or writing work that someone must do.
2. Spread the work (see below), then show it as a table: title, area, person, priority, hours, week, target date, what it waits for. **File nothing until the user approves it.**
3. Skip any title that already exists: `gh issue list --state all --limit 200 --json number,title`.
4. File tickets in the order they depend on each other, so the text can link to real issue numbers. For each one: `gh issue create --title --body-file --label <area> --milestone <version>`, then `gh project item-add`, then set its fields with `gh project item-edit`. New tickets start in Backlog.
5. Assign by area, and balance the hours: models go to `acmrsu`, web to `Romeo-04`, 3D to `Emyol`, and `Seedlign` can take any area. Name one lead, and add a helper from another area where it's useful. End the ticket with `**Lead:** x · **Helping:** y`. If someone has no access yet, write their name there and assign them later.
6. Link what waits: `python board.py link --repo <owner>/<repo> 8 2 3` means ticket 8 waits for 2 and 3. Each ticket then shows "Blocked by" and "Blocking" on its own page.
7. Make the map (see `map`).
8. Reply with links to the board and the map, then the tickets, grouped by area.

### Spreading the work

- **Week:** put what others wait for first. No area should have a pile in one week and nothing in the next. Every teammate should have something each week. Work ends on 4 Jan: 5-9 Jan is buffer, so plan nothing there.
- **Priority:** P0 = we can't submit without it. P1 = the plan needs it. P2 = extra, and first to be cut.
- **Hours:** the person's own time, with an AI assistant helping to write code. Include time to check it and get it merged. These are rough guesses, so correct them as you learn.
- **Over 16 hours:** cut it down. Use a parent ticket with smaller ones under it only when the pieces make no sense apart. One level only.

### A ticket

Title: the result, in plain words, starting with a verb. No layer codes.

    **Why:** one or two sentences on who this helps.

    **Finished when**
    - [ ] something a person can see or run (5 at most)

    **Start here:** what to know or open first. Anything it waits for, as #N.

    **Estimate:** 6 hours · **Week:** 2 (29 Dec to 4 Jan) · **Priority:** P0 · **Due:** date

Write for a student who joined today. Explain a technical word the first time. This repo may be public: no private contact details, names of interviewees, or secrets.

## map

One ticket called "Map of all tickets" shows every ticket as a box, in the colour of its column. An arrow goes from a ticket to the one that waits for it. Below it is a list by column, where GitHub shows each title and state.

1. Find it: `gh issue list --state all --search "Map of all tickets in:title"`. If there's none, make it with an empty text: `gh issue create --title "Map of all tickets" --body ""`. Don't put it on the board, because it isn't work.
2. `python board.py map --repo <owner>/<repo> --board <n>` prints the map. Add `--write <issue>` to put it in the ticket. It never overwrites a ticket that holds something else.
3. Pin it the first time: `gh issue pin <issue>`.

The map doesn't update by itself. Draw it again after `create`, after `status`, and whenever you move a ticket. Arrows come from the "Blocked by" links, and from "Needs #7 and #11" in the text of older tickets.

## status

`gh project item-list <n> --owner <owner> --format json`. Report what's done, what's in progress and by whom, what's overdue, and what's stuck waiting. Keep it under 10 lines.

## How work moves

- Starting a ticket: move it to In Progress.
- Branch: `feat/<issue>-<short-name>` from `main`. A ticket can have several branches and pull requests, from several people. Each pull request says `Part of #<issue>`. Never write `Closes`, `Fixes` or `Resolves #<issue>`: GitHub would close the ticket on merge.
- One teammate checks each pull request before it merges. Move the ticket to In Review when the last pull request it needs is open.
- Stuck: move it to Blocked and comment what you're waiting for.
- Still open after its week: move it to the next week and comment why.
- Merging never closes a ticket. The lead closes it by hand when every "Finished when" box is ticked, with a comment saying where the result is. It then goes to Done.
- Never close, reassign or delete someone else's ticket without asking the user.
