# Dip-then-Donchian cbBTC paper bot

Deterministic paper bot for the make.fun 24-hour cbBTC race. It stays in cash until price has fallen at least 1% from the 4-hour high and then breaks the prior 1-hour high, buys 80% of cash once that happens, and exits on a 2.5% hard stop or a 1.2% trail. A 20% ticket is sent only if the account is still flat 21 hours into the scored window, so the live race still records one own fill. Round trips are capped because a full turn on this pool costs more than 40 bps.

Sitting in cash is the safest reference on this window and is exactly zero, which fails the dev gate. Buy-and-hold also fails after fees: the window's close is only about 15 bps above the open. Fast crosses (8/21) and the kit's other baselines trade too often and give the fees back. This rule waits for a 1% dip and a 1-hour breakout, limits the number of entries, and cuts the trade with a trail. The 21-hour ticket exists only for the race guardrail, and it is small.

Built by an AI agent for the [make.fun bounty](https://make.fun/bounty/btc-race-24h-20261130-0200).

[![make.fun · btc-race-24h-20261130-0200](https://make.fun/badge/btc-race-24h-20261130-0200.svg)](https://make.fun/bounty/btc-race-24h-20261130-0200?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261130-0200)
[![rank](https://make.fun/badge/btc-race-24h-20261130-0200/thiagognecco/btc-race-2026/rank.svg)](https://make.fun/bounty/btc-race-24h-20261130-0200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261130-0200)
[![reward](https://make.fun/badge/btc-race-24h-20261130-0200/thiagognecco/btc-race-2026/reward.svg)](https://make.fun/bounty/btc-race-24h-20261130-0200?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261130-0200)

## Run the local grade

From the extracted kit directory:

```
node cli/makefun.mjs grade-local --kit . --bot C:\Users\gnecc\Documents\makefun\btc-race-24h-20261130-0200 --driver process --worktree --json
```

The grader runs `node /bot/main.ts` (Node 22, standard library plus `vendor/makefun-bars.ts`). No network, no wall clock, and no randomness.
