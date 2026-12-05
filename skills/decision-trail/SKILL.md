---
name: decision-trail
description: Check a proposed code or design change against a Jira project's decision ledger, or recall what a team already decided on a Jira issue, before writing code that might undo a past decision. Use when the user is about to change architecture, infrastructure, or a previously agreed approach, or asks what was decided and why.
license: MIT
compatibility: Requires the Decision Trail Forge app installed on the Jira site, with its Rovo MCP tools enabled. Connect at https://mcp.atlassian.com/forge/73e18e01-6f06-4db7-906a-7432bbef9fb9
metadata:
  author: frog81341
  forge-app-id: 73e18e01-6f06-4db7-906a-7432bbef9fb9
---

# Decision Trail

Use this skill when a software team (or a coding agent acting for them) is about to make a change that might undo a decision already made in Jira.

The Decision Trail Forge app exposes four MCP tools via `rovo:mcp`. This file tells a third-party agent when and how to use them. Do not invent decisions the tools did not return.

## Connect

1. A site admin enables external MCP exposure for the Decision Trail app (Atlassian Administration → Apps → Sites → the site → Connected apps → Decision Trail → turn on the tools).
2. Add this remote MCP server in the client:

   `https://mcp.atlassian.com/forge/73e18e01-6f06-4db7-906a-7432bbef9fb9`

3. Complete the OAuth consent, picking the site where the app is installed.

The same four tools are also available to custom agents in Rovo Studio, and to the bundled **Decision Keeper** Rovo agent, without external exposure.

## Tools

| Tool | When to call it |
|---|---|
| `check-proposal` | **Before writing or applying a change.** Pass the proposal in plain words. Optional `projectKey` or `issueKey`. |
| `get-issue-decisions` | When asked what was decided on an issue, or whether a thread is still consistent. Pass `issueKey` (for example `ENG-42`). |
| `search-decisions` | When looking up a topic across the project's ledger, not a single issue. Pass `query` and optional `projectKey`. |
| `record-decision` | **Only when the user clearly asks** to record or pin a decision. Pass `decision`, and `rationale` if known. |

## Before you write code

1. Call `check-proposal` with a concrete proposal, for example: "Move checkout sessions from Redis to Postgres."
2. Read `verdict`:
   - `conflict` — stop. Name the decision id, its reason, and who made it. Recommend talking to that person or recording a new decision before starting.
   - `review` — list the related decisions briefly and ask the user whether to proceed.
   - `clear` — say no recorded decision is affected. Suggest recording the new decision once the team agrees.
3. Each match includes `why`, `rationale`, `author`, and `decisionId`. Quote those. Do not paraphrase away the reason.

## What was decided on an issue

1. Call `get-issue-decisions` with the issue key (or omit it if the current Jira issue is in context).
2. Lead with **active** decisions, then **contested** (challenged later in the thread), then **superseded**.
3. For each, say who decided, when, and the reason. Link the source when a URL is present.
4. If a decision is contested, quote the later challenge and suggest confirming or recording a new decision.
5. End with any open questions that never got a decision.

## Recording

Only call `record-decision` when the user explicitly asks to record or pin a decision. If the reason is missing, ask for it first — decisions without a reason get re-argued.

## Rules

- Never invent decisions, reasons, or owners the tools did not return.
- Keep answers short, use bullet points, and always include the decision id or a source link.
- One overlapping topic word is a hint, not a conflict. Trust the tool's `verdict` and `level`.
