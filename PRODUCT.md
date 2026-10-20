# 2027-Tracker

The product specification in [docs/MVP.md](docs/MVP.md) is authoritative. The visual specification and existing reference boards in [docs/DESIGN.md](docs/DESIGN.md) are fixed for this implementation.

This is an English, mobile-first habit app for iOS and Android, with the same core screens on Expo Web. The user tracks personal progress and can optionally compare it in a Competitive community. Completed actions increase a fictional personal stock; real elapsed time decreases it. The stock has no monetary value and does not measure personal worth.

The primary task is to choose manageable actions, plan days, explicitly start a run, and record actions. History, transparent rules, free restarts, and control over local data support that task. The interface uses a calm dark blue ground, white sans-serif text, mint chart lines, angular tiles, and four tabs. Competitive extends the existing visual system with an optional relative leaderboard. Fabricated history, coercive upsells and paid revival remain excluded.

Tracking works without an account or network. Web uses persistent IndexedDB; native uses SQLite. The top-right account icon opens registration and sign-in with a unique account name and password, plus account management. Signed-in accounts privately sync habits, tasks and progress across devices with offline persistence and explicit conflict choices. Competitive uses the same account and a separate event outbox; private titles are never shown to other players. No email or verification service is required. See docs/accounts.md and docs/competitive/04-server.md.

Advertising and the non-consumable remove-ads purchase are release requirements. They must remain unavailable until real store products, provider configuration, age/consent policy, and native sandbox validation exist. This implementation does not simulate a successful payment or initialize an advertising provider.
