# 2027-Tracker

The product specification in [docs/MVP.md](docs/MVP.md) is authoritative. The visual specification and existing reference boards in [docs/DESIGN.md](docs/DESIGN.md) are fixed for this implementation.

This is an English, mobile-first habit app for iOS and Android, with the same core screens on Expo Web. The user competes with their own past actions. Completed actions increase a fictional personal stock; real elapsed time decreases it. The stock has no monetary value and does not measure personal worth.

The primary task is to choose manageable actions, plan days, explicitly start a run, and record actions. History, transparent rules, free restarts, and control over local data support that task. The interface uses a calm dark blue ground, white sans-serif text, mint chart lines, angular tiles, and four tabs. No redesign, fabricated history, social ranking, coercive upsell, or paid revival belongs in this MVP.

Core data stays on the device. No account or network is required by the native tracking logic. Web uses persistent IndexedDB; native uses SQLite. Export and import are explicit user actions.

Advertising and the non-consumable remove-ads purchase are release requirements. They must remain unavailable until real store products, provider configuration, age/consent policy, and native sandbox validation exist. This implementation does not simulate a successful payment or initialize an advertising provider.
