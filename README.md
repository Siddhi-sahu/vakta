# Untitled call agent

> Working title. The product name is not chosen yet.

**An agent that makes the phone call you keep putting off, in the other person's language.**

You write the chore in Hindi or English: "ask the plumber to come on Saturday morning", or "tell the landlord the geyser is broken". The agent phones that person, handles the back-and-forth, then tells you what happened, with a transcript.

Built for the [Sarvam Year-End Hackathon](https://www.sarvam.ai/year-end-hackathon), Stop Procrastinating track.

## Status

**Planning, 25 December 2026.** There is no app to run in this repository yet. Progress is tracked in [.plan](.plan/README.md).

## Why

Many people in India live in cities where they don't speak the local language. The calls they avoid are often small ones: a repair, a delivery, a landlord. A form or a translation app doesn't help when the other person only answers the phone.

## How it will work

1. You enter the chore, who to call, and the language they speak.
2. The app shows the agent's opening line and what it will try to settle. Nothing is dialled until you approve it.
3. The agent makes the call and holds the conversation.
4. You see done, partly done or not done, a short summary, any agreed details, and the transcript.

There are two ways to make the call. Both use the same agent and the same result screen:

- **Phone call:** the agent rings a real number.
- **Browser call:** someone plays the other person through the laptop's microphone. This is the backup if a calling number isn't ready.

We are testing in Hindi and English only. More languages come later.

## Where Sarvam is used

| Step | Sarvam product |
| --- | --- |
| Turn the chore into a call plan and opening line | Sarvam 105B |
| Hold the live conversation | Voice Agents |
| Fetch the transcript after the call | Voice Agents analytics API |
| Write the summary and translate the transcript | Sarvam 105B |
| Judge done, partly done or not done | Sarvam Prism |

## Planned architecture

```text
Browser: chore form > check screen > call screen > result screen
   |
Our server: plans the call, holds the API keys, writes the report
   |
   +-- Sarvam 105B and Prism
   +-- Voice Agents --> phone call, or browser call
```

The assumed stack is TypeScript and Next.js. It is [not confirmed yet](.plan/decisions.md).

## Setup

Setup steps will be added with the first runnable version, in [phase 1](.plan/phase-1-ui.md).

## Privacy

- The agent says at the start that it is an automated assistant, and who it is calling for.
- API keys stay on the server.
- Phone numbers and real transcripts are never committed here.

## In this repository

| File | What it is for |
| --- | --- |
| [.plan/README.md](.plan/README.md) | The build plan, in phases from UI to backend to submission |
| [.plan/decisions.md](.plan/decisions.md) | What is decided, assumed and still open |
| [AGENTS.md](AGENTS.md) | Rules for AI coding agents working here |
| [CLAUDE.md](CLAUDE.md) | Loads those rules into Claude Code |
| [.plan/subagents.md](.plan/subagents.md) | How to split work between subagents |
