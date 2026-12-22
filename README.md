# Atelier: a personal daily dashboard

**One screen for the day: calendar, tasks, notes, habits and a focus timer,
with a summary of how the week is going. It works on a phone as an installable
app.**

## In plain terms

Most people keep these things in five different apps. Atelier puts them in one
place and adds an overview that pulls from all of them.

| Section | What it does |
|---|---|
| Overview | Today's tasks, upcoming events, habit streaks and focus time at a glance |
| Calendar | Events by month, added and edited in place |
| Tasks | A to-do list with due dates and overdue highlighting |
| Notes | Free-form notes |
| Habits | Daily habits with streak tracking |
| Focus | A work timer that logs each session, optionally against a task |
| Insights | Charts of tasks completed, habits kept and focus time |
| Settings | Light and dark theme, timer lengths, and data sync |

## How it stores data

- Everything is saved in the browser by default, so it works with no account.
- Entering a sync key turns on syncing between devices through Supabase. The
  key is the only identity: there is no sign-up and no email.

## Run it

```bash
npm install
npm run dev
```

Then open http://localhost:3000. Syncing needs two environment variables,
`NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Without them
the app runs with browser storage only.

## Built with

Next.js, React, Tailwind CSS and Supabase, with Claude Code as the coding
assistant. The whole interface lives in `app/page.js`.
