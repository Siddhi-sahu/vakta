


# Vakta

**An agent that makes the phone call you keep putting off, in the other person's language.**

You write the chore in Hindi or English: "ask the plumber to come on Saturday morning", or "tell the landlord the geyser is broken". The agent phones that person, handles the back-and-forth, then tells you what happened, with a transcript.

https://github.com/user-attachments/assets/5943ce89-8e01-4c2c-9dba-2e0442c80497


Built for the [Sarvam Year-End Hackathon](https://www.sarvam.ai/year-end-hackathon), Stop Procrastinating track.

## Status

**26 December 2026.** Live at https://web-flame-six-50.vercel.app. The app places real phone calls and reports back. We tested it with two real calls to our own phone: one in Hindi, and one that switched from Hindi to English. There are also practice calls, where Sarvam 105B plays the other person and no phone rings.

## Try it

1. Open https://web-flame-six-50.vercel.app and sign in with Google.
2. Tap the mic and say it all at once: "Call Ramesh on 98…, and ask if he can fix the tap on Saturday." The form fills itself. You can also type.
3. Check the phone number and prepare the call.
4. Choose **Practice**. No phone rings, and Sarvam plays the other person.
5. For a **real phone call**, ask us for the passcode. Only call someone who knows you.

## Why

Many people in India live in cities where they don't speak the local language. The calls they avoid are often small ones: a repair, a delivery, a landlord. A form or a translation app doesn't help when the other person only answers the phone.

## How it will work

1. You say who to call, their number and what to ask. The app fills in the form. You can also type it.
2. The app shows the agent's opening line and what it will try to settle. Nothing is dialled until you approve it.
3. The agent makes the call and holds the conversation.
4. You see done, partly done or not done, a short summary, any agreed details, and the transcript.

There are two ways to make the call. Both use the same agent and the same result screen:

- **Phone call:** the agent rings a real number.
- **Browser call:** someone plays the other person through the laptop's microphone. This is the backup if a calling number isn't ready.

The screens are in Hindi and English, and a call starts in one of those. On a real call, the agent is told to switch if the other person speaks Bengali, Gujarati, Kannada, Malayalam, Marathi, Odia, Punjabi, Tamil or Telugu. You get the report and a translation in your own language. On a real call we have only tested switching to English so far.

## Where Sarvam is used

| Step | Sarvam product |
| --- | --- |
| Turn a spoken request into text | Saaras speech to text |
| Pick out the name and the chore from it | Sarvam 105B |
| Read the check and result screens aloud | Bulbul text to speech |
| Turn the chore into a call plan and opening line | Sarvam 105B |
| Hold the live conversation | Voice Agents |
| Fetch the transcript after the call | Voice Agents analytics API |
| Write the summary and translate the transcript | Sarvam 105B |
| Judge done, partly done or not done | Sarvam Prism |

## Architecture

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

**Run it with real sign-in and Sarvam:**

1. Copy `.env.example` to `.env` and fill it in. For now you need `DATABASE_URL`, `SARVAM_API_KEY`, `PHONE_ENCRYPTION_KEY`, and the Google and Better Auth settings.
2. In Google Cloud, add `http://localhost:3000/api/auth/callback/google` as a redirect address.
3. Create the database tables, then start the app:

```bash
npm run db:migrate
npm run dev
```

**Place real calls:**

1. Set up the agent in Sarvam with [docs/agent-instructions.md](docs/agent-instructions.md), and commit it.
2. Fill in the `SARVAM_AGENT_API_KEY`, `CALL_PASSCODE` and other agent and phone settings in `.env`.
3. Prepare a call, choose "Real phone call", and enter the passcode.

Each approved plan can ring once. Real calls only go out from 9 AM to 9 PM, India time.

**Put it online with Vercel:** set the root folder to `apps/web`, and add the settings from `.env.example`. Use your live address for `BETTER_AUTH_URL`, and add it to Google's redirect addresses too. `CRON_SECRET` lets Vercel run the daily clean-up. Apply database changes with `npm run db:migrate` before you deploy.

`npm test` runs the tests, and `npm run check` checks types and lints. `npm run test:live` tests against live Sarvam and uses a few credits.

Each user gets 5 recordings, 10 read alouds, 5 call plans, 5 practice calls and 3 real calls a day. Everyone together gets 15 real calls a day. Change this in [limits.ts](apps/web/lib/limits.ts).

## Privacy

- The agent says at the start that it is an automated assistant, and who it is calling for.
- API keys stay on the server.
- Users see only their own calls, and can delete them. Calls older than 30 days are hidden, then deleted by a daily clean-up.
- Phone numbers are encrypted in the database. The browser only gets the last 4 digits back.
- Sarvam keeps its own recording and transcript of each real call.
- The app has a [privacy page](https://web-flame-six-50.vercel.app/privacy) in both languages.
- Phone numbers and real transcripts are never committed here.

## In this repository

| File | What it is for |
| --- | --- |
| [apps/web](apps/web) | The Next.js app |
| [packages/core](packages/core) | Shared types, call plans, reports and sample data |
| [packages/sarvam](packages/sarvam) | The only code that talks to Sarvam |
| [docs/agent-instructions.md](docs/agent-instructions.md) | The voice agent instructions to paste into Sarvam |
| [AGENTS.md](AGENTS.md) | Rules for AI coding agents working here |
| [CLAUDE.md](CLAUDE.md) | Loads those rules into Claude Code |

## License

[MIT](LICENSE)
