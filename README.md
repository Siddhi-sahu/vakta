# Vakta

**An agent that makes the phone call you keep putting off, in the other person's language.**

You write the chore in Hindi or English: "ask the plumber to come on Saturday morning", or "tell the landlord the geyser is broken". The agent phones that person, handles the back-and-forth, then tells you what happened, with a transcript.

Built for the [Sarvam Year-End Hackathon](https://www.sarvam.ai/year-end-hackathon), Stop Procrastinating track.

## Status

**26 December 2026.** All screens work on sample data, and Google sign-in is set up. The app doesn't place real calls yet.

## Why

Many people in India live in cities where they don't speak the local language. The calls they avoid are often small ones: a repair, a delivery, a landlord. A form or a translation app doesn't help when the other person only answers the phone.

## How it will work

1. You type or speak the chore, and enter who to call and the language they speak.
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

The stack is TypeScript and Next.js, with a Neon Postgres database. Prisma handles the database, and Better Auth handles Google sign-in.

## Setup

You need Node 22.18 or newer.

**Try it on sample data.** This needs no keys, and no phone rings:

```bash
npm install
npm run rehearse
```

Open http://localhost:3000.

**Run it with real sign-in:**

1. Copy `.env.example` to `.env` and fill it in. For now you need `DATABASE_URL` and the Google and Better Auth settings.
2. In Google Cloud, add `http://localhost:3000/api/auth/callback/google` as a redirect address.
3. Create the login tables, then start the app:

```bash
npm run db:migrate
npm run dev
```

`npm test` runs the tests, and `npm run check` checks types and lints.

## Privacy

- The agent says at the start that it is an automated assistant, and who it is calling for.
- API keys stay on the server.
- Phone numbers and real transcripts are never committed here.

## In this repository

| File | What it is for |
| --- | --- |
| [apps/web](apps/web) | The Next.js app |
| [packages/core](packages/core) | Shared types and sample data |
| [docs/agent-instructions.md](docs/agent-instructions.md) | The voice agent instructions to paste into Sarvam |
| [AGENTS.md](AGENTS.md) | Rules for AI coding agents working here |
| [CLAUDE.md](CLAUDE.md) | Loads those rules into Claude Code |

## License

[MIT](LICENSE)
