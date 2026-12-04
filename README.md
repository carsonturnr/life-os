# life-os

A password-protected "Today" page for a personal Linear workspace. Linear is the database; this page is a calmer way to look at it.

- **Today:** overdue, due today, in progress, and the next 7 days, across every team.
- **By project:** open issues grouped by project (or by team when there's no project), sortable by due date, urgency, status or recently updated.

One Vercel function, plain Node, no dependencies.

## Deploy

1. In Linear: Settings → Security & access → Personal API keys. Create a **read-only** key.
2. `vercel deploy --prod` from this folder.
3. In the Vercel project, add two environment variables, then redeploy:
   - `LINEAR_API_KEY`: the key from step 1
   - `PAGE_PASSWORD`: any password. The browser asks for it; the username can be anything.

The page refuses to load until both are set. "Today" uses New York time; change `TZ` in `lib.js`.

## Test

```
node --test
```

## License

MIT
