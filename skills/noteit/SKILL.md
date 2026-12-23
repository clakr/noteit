---
name: noteit
description: Track work in noteit, an agent-first task tracker, through its MCP server or the `noteit` CLI. Use to create, organise, start, complete and prioritise projects, sections, tasks and subtasks, keep a people directory and what tasks wait on, link tasks, write notes with file attachments, track FYIs, and read a task's activity log or full context. Explains how to connect; the `Guide` call then explains every call.
---

# noteit

noteit holds your projects, tasks, notes and people. This skill only covers connecting. Once connected, call `Guide`: it answers with the index of noteit's guide for agents, which explains how arguments nest under `input`, ids and retries and citing a source, lists every call, and names the topic pages to read when you need them, such as `rejections` after a call is rejected. Read the index before your first other call.

## Over MCP

Add noteit as a remote MCP server at `<server url>/mcp`, and sign in through OAuth when your harness asks. The server tells you on connect to call the `AgentApi_Guide_ask` tool first, with `{ "input": {} }`.

## With the CLI

```sh
noteit login --url <server url>                         # once per machine; opens the browser
noteit api guide --json '{"input":{}}' | jq -r .guide   # the index, as Markdown
noteit api guide --topic sources | jq -r .guide         # one topic's page
```

The CLI prints each reply as JSON, so the guide comes back as `{ "guide": "<Markdown>" }`.
