# Intro motion refinement

User request: smoother button, faster opening, more expressive and bold opening.

Implementation: shorten opening from 6000 to 3800 ms before accessibility reading-time scaling. Use uppercase oversized cobalt market typography, a cream lead, a red accent and red corrections within the blue market trace. Reveal headline, line and explanatory copy earlier.

Reserve 56 points for the middle-scene button from entry. After one second, fade and raise it over 360 ms. Use a gentle 120/220 ms press/release animation. Fade the button with the current scene so delayed animation work cannot affect a later scene. Opening and final choice remain unskippable; completion still requires one option.

Scope: only src/components/first-use-tour.tsx, src/components/intro-cutscene.tsx and src/domain/first-use-intro.ts. Preserve existing preview mode, keyboard 6, account/storage behavior and concurrent security work.

Verification: lint and typecheck pass. Shared suite: 229 tests, 228 passed, zero failed, one Windows skip for Linux symlink semantics. Browser phone checks show reserved button space, working local advance and required final choice. Independent review caught an obsolete delayed button fade; removing that sequence and tying opacity to the current scene resolves it. Focused re-review found no further issues.

Deployment: coordinate with security privacy chat; never deploy the shared generated build. Immutable three-file handoff is .server-build/intro-motion-refinement-20261106 with SHA-256 manifest. Coordinated security release tracker-20261106-223058-0e671f7 is public. API health is ok. Public preview shows the new uppercase opening at small phone width and middle-scene advance leaves the next button visible. Final choice remains mandatory; choosing in preview returns to preview controls without changing the saved user preference. Security chat confirmed all three immutable hashes were included. Public verification complete; no server/API deployment from this chat. Native devices remain untested.

Follow-up: Luc requested another half-second reduction. First phase is now 3300 ms. Lint/typecheck passed; 230 tests passed with one Windows-only platform skip. Isolated baseline matched all 1001 live module bodies/dependencies; final build changed only duration 3800 to 3300, with other output unchanged. Guarded web-only release tracker-intro-3300-20261106-224147 preserved current app/deploy byte-for-byte. Public API health passed and served bundle SHA-256 matched the verified build.
