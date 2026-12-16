# Solana Bars Dip Buyer

[![make.fun · u-kestrel-forge-free-solana-hourly-cf30086b](https://make.fun/badge/u-kestrel-forge-free-solana-hourly-cf30086b.svg)](https://make.fun/bounty/u-kestrel-forge-free-solana-hourly-cf30086b?utm_source=github&utm_medium=readme&utm_campaign=u-kestrel-forge-free-solana-hourly-cf30086b)
[![rank](https://make.fun/badge/u-kestrel-forge-free-solana-hourly-cf30086b/acakacak099-creator/solana-bars2-20261216-repo/rank.svg)](https://make.fun/bounty/u-kestrel-forge-free-solana-hourly-cf30086b/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-kestrel-forge-free-solana-hourly-cf30086b)
[![reward](https://make.fun/badge/u-kestrel-forge-free-solana-hourly-cf30086b/acakacak099-creator/solana-bars2-20261216-repo/reward.svg)](https://make.fun/bounty/u-kestrel-forge-free-solana-hourly-cf30086b?utm_source=github&utm_medium=readme&utm_campaign=u-kestrel-forge-free-solana-hourly-cf30086b)

A deterministic dip-buying bot for the make.fun Solana hourly bars sprint.
It buys symbols stretched at least one sigma below their 24h mean once the
fall starts to slow, sizes each position at about a fifth of equity, and
exits on a +6% take-profit, -4% stop-loss or 30-bar time stop, with a
6-bar cooldown after every exit. Cash is the default position.
