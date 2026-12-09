# token-launch-radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/moon-creat/token-launch-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/moon-creat/token-launch-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

A token launch radar: it reads one sealed snapshot of the protocol universe, ranks every protocol that records no token by an implied value calibrated on the snapshot's own live-token peers (the median market-cap / TVL of each category), and renders a filterable dashboard with the model's full working and a concrete farm plan for every row.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input /path/to/snapshot.json
```

In the grader's container the snapshot is mounted at /input and the board is written to /output, so plain `node main.ts` is enough there. Node 22 or later, standard library only.

---

<sub>Entered on [make.fun](https://make.fun/?ref=44jk8kx9&utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
