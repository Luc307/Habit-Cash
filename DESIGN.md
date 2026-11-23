# Visual design

## Overview
Warm cream, ink navy, cobalt and accent red. Opaque reading surfaces sit beneath translucent navigation. Automatic appearance follows device settings first. If unavailable, local device time selects light from 07:00 to 18:59 and dark from 19:00 to 06:59. Appearance is automatic only; old saved manual overrides are ignored. Preserve existing screens, information and behavior. No slogans, scoreboards or additional features.

## Colors
- Cream supports reading. Light mode uses a cream canvas #F7F1E6 and reading surfaces #FFFBF3. Navy anchors selected controls and compact icon stages. Reading panels share the same cream surface. The stock header stays integrated with its chart. The Competitive badge sits directly inside its progress ring. Dark mode uses navy #101A2D and elevated #182741 with cream text #F8F0E1.
- Blue signals actions, selection and progress. Light mode uses cobalt #234FBD and dark mode uses #88ACFF. Filled accent buttons use the current canvas color for their labels.
- Dark red uses vivid #FF4D57. Light mode uses a blue splash with the same position and intensity as the red splash in dark mode, on a cream canvas. Red adds a soft background wash and one strong focal point per main tab. Home emphasizes the stock value, Plan the Create button, and Progress the full stock chart. Goals uses blue to connect weekly habit check-ins to the stock they earned. Community emphasizes entry, the invite code or the active countdown. Competitive emphasizes entry, Find opponents or the match deadline. Warnings and losses use amber with clear labels. Missed days use a neutral dash.
- Categories retain muted blue tints on emoji tiles. Objective cards use neutral borders. Saved custom colors remain valid in older backups and do not affect rendering.

## Typography
Shared system font. Page titles are bold (800), up to 54 with letter spacing -2.2; back-page titles use 42 with letter spacing -1.4. Home stock uses responsive tabular numerals capped at 66, letter spacing -2, and no whitespace after the currency symbol. Headings use 28/700, subheadings 21/700, body 16 with line height 25, and secondary text 13 with line height 20. Goal hints use 20/700 with 14-point supporting text and line height 22. Action titles and tabular values use 16/600. Navigation labels use 12, reduce to 10 below 400 points, then to 9 when a tab is narrower than 56 points. Chart axes use Arial at 12.

## Layout
Content width at most 624, horizontal padding 24, section spacing 30. Standard content has top padding 84 and bottom padding 132; back pages use top padding 24. Reading tiles use padding 22; action cards use padding 12 and minimum height 76. Home groups action rows with gap 12. Long lists scroll with clearance beneath the last row for floating navigation. Floating navigation is at most 592 wide, with side margins of at least 12 and bottom clearance of the safe-area inset or 12, whichever is greater. Chart geometry follows its measured width, with height clamped between 196 and 246.

## Elevation & Depth
Glass belongs to navigation, date controls, account control and buttons. A soft red wash sits behind opaque content, opposite a blue wash. Compatible iOS uses native Liquid Glass. Earlier iOS and web use blur for unselected controls. Android and iOS Reduce Transparency use opaque theme surfaces. Floating navigation has a soft shadow and uses a single selected fill. Home groups the stock value and compact chart on one raised reading surface with a chevron to open the stock detail screen. Charts use a faint gradient area, dashed grid, rounded accent line and glowing endpoint. Goal markers use rounded gold dashes across charts. Use bright gold with an amber glow on navy and antique gold with a soft sand-colored glow on cream.

## Shapes
Reading surface, field and button radius 16, default glass radius 28, floating navigation radius 38, active tab radius 31 with a selected fill radius 30. Home date controls use radius 24. Category icons sit inside a tinted square with radius 12, a fine border and inset highlight. Warm separators in light mode and blue-gray separators in dark mode define surfaces.

## Components

Home keeps the account control at the top right. Appearance follows device settings, with local daytime as fallback. Device appearance changes update live; local time refreshes while active and on foreground. Status bar content follows the resolved theme.
Shared buttons have a minimum height of 52; fields have a minimum height of 56. Selected buttons use the theme accent for text and border. Compact text buttons use the shared framed surface; buttons with an explicit background omit the glass layer. Disabled buttons reduce opacity to 0.45. Glass buttons keep a stable surface during presses. Both appearances use a continuous one-point border of a single color and a restrained offset shadow. Presses lower the button and tighten its shadow. Selected buttons use navy with cream labels.

Category symbols use native emojis for Strength, Intelligence, Focus and Discipline. Action cards retain existing content, editing and completion behavior; completed rows retain full opacity. Objective checkbox borders and checked fills use the shared accent color; checks use the dark background color. Disabled and pressed checkbox controls retain their opacity feedback. The active floating tab uses a selected theme fill with the theme accent. Tabs have a minimum height of 60 and hide when the keyboard opens.

Light-mode Home and Habits were reviewed in a 390px mobile browser viewport; Home was also reviewed at desktop width. The saved selection was checked after reload. These checks do not validate native optical behavior. Native iOS/Android appearance and real optical behavior remain unverified and require a development build and device review.

## Do's and Don'ts
- Reuse shared theme and components across pages.
- Keep generous spacing, readable content and existing product behavior.
- Use the same color roles in both appearances.
- Keep category tints on icon tiles and pair color with an icon or label.
- Do not add slogans, scoreboards or features as part of visual work.
- Do not treat the reference image's illustrative data as required copy.

Goals lets users switch between personal goals. Each goal has a Monday–Sunday check-in strip, linked habits and their stock contributions. Optional numeric targets use an inline amount editor. The goal editor shares Save and Delete buttons with the objective editor. Gold identifies the next stock milestone in the expandable list below the chart on the stock detail screen opened from Home. Home uses a 112-point chart. Full chart height responds to width at 0.58, bounded to 196–246.

Safety and privacy uses a white reading surface, near-black text and monochrome controls in both appearances. Account uses divided settings rows with switches. Safety and privacy groups policy links, backups and sync, community safety, account actions, and help. Policy links use underlined text.

Task dates use an expandable inline calendar shared across web, iOS, and Android. Weeks start on Monday. Month controls, Today, and No date support selection without typing. Selected dates use a border and fill; today uses a border. Date calculations use UTC calendar days to avoid time-zone and daylight-saving shifts. Native device appearance remains unverified.

Home orders objectives by Task, Habit, then Quit, with descending percentages within each kind. Habit rows show a combined reward including the unlocked rank boost; creation keeps the base percentages. Home charts show the latest 36 hours. Tracking defaults to 7D and also offers 1D, 30D and 90D. Progress expands the default scale by at most 12% to fit a nearby goal. Distant goal lines stay outside the plot. Navigation changes tabs only through buttons. Horizontal category filters retain their own scroll gestures.

Competition results show community name, round information, personal finish, stock change and final standings, then the growth chart. Subtle dividers separate those groups. Sequential reveals settle within 2.1 seconds: community, finish heading, a gently scaling rank, outcome, stock change, individual standings, then the chart. Reduced motion shows everything immediately. Exit remains available throughout, fades out in 160ms and has 28 points of bottom clearance in addition to safe area. No replay, details, duplicate standings or chart mode controls appear in this scene. All chart Y-axis labels round to whole numbers; chart geometry, endpoint labels and inspection values retain their precision.


## Community and ranked Competitive

The existing round screen is Community. The idle Competitive page has two elements: a centred league emblem inside a progress ring, with rating and division beneath; and a saturated blue Find match button with a trophy, arrow and subtle press scale. There is no challenge selector or rules disclosure. Matchmaking uses one shared queue. The league opens an 88%-height bottom sheet with the Home sheet's dimmed backdrop, rounded top corners, drag handle, spring return and reduced-motion behaviour. It shows the current rank, stacked league sections, division thresholds and reached/locked indicators. Recent matches and independent review actions sit inside the sheet. Active match screens use a compact league row and preserve photo submission and review. League emblems use the original winged silhouette with layered metal, raised bevels and faceted stones. Each tier has a distinct material and center stone profile. Existing system typography, themed surfaces, glass navigation and spacing remain shared. Navigation labels use the shared responsive sizes.

Competitive lobbies place a centred large countdown and localized start date beneath the page title, followed by a simple player table. Active rounds show the localized ending date and total hours left. The shared Community chart and leaderboard precede objectives. Each objective uses the standard habit/task card with category icon, name, kind, reward and camera control, replaced by an uploaded thumbnail. The feed uses subtle bordered posts with a large image, separate completion/upload dates, and a reversible flag counter out of two. Two flags dim evidence; undo stays available. Search helper copy sits inside the full-width Find opponents button, to the right of its label. Competitive has a white 1 on a red circle until the received round opens. Rating labels use Elo.

The active Competitive page separates Leaderboard, Your objectives and Feed with simple divider lines and identical 21-point subheadings. Scheduled habits and unfinished tasks are prefilled with muted colors and working camera controls. Completed rows restore their category color and say Completed with a photo still needed; uploaded rows say Counts in competition and keep their color. Each camera icon opens camera/upload choices. Uploading an unchecked objective completes it. Rejected evidence shows Credit removed. Feed posts use one player/objective header, one image, and one footer containing each completion/upload timestamp once. The feed ends the user-facing round content, followed only by Developer tools. All progress, including developer simulations and recent results, uses percentages.

Community lobbies use a left-aligned round name, compact phase and duration row, and a bordered invite surface with a selectable code and copy feedback. The player roster places avatars first, league and host details below names, and highlights the current player with the reading surface. Active rounds feature a centred countdown above the existing chart, followed by growth-sorted standings with right-aligned percentages. Start round is a full-width accent action; Leave community is a quiet action retaining its confirmation. Existing round rules and test-mode disclosure remain unchanged. Community lobby and active-round layouts were reviewed with synthetic data at phone widths; native device rendering remains unverified.
Community entry keeps a centred community emblem, a saturated Create community action and a glass Join with code action. Round rules appear directly below those actions, followed by Developer tools. Joined rounds use 40-point section spacing, more generous player rows and subtle dividers below the header and chart and above round actions.

Competitive photo selection and review stay in one compact bottom sheet with a close icon, two source choices, a tappable image preview and one primary upload action. The objectives list keeps its original height while the sheet is open; no inline Cancel or Choose another photo buttons are added.

Daily progress groups each habit into a card with a date range and a centered seven-column grid up to 252 points wide. Weekday headings follow the first date of each grid. A shared legend explains the marks. Blue checks indicate completed days, a neutral dash indicates missed days, and a flag marks the finish date. Community charts use a solid local line and muted blue and slate opponent lines with dash patterns.


Both opening scenes use the shared cream, blue and red roles. Light mode has a cream reading canvas with cobalt paths and muted red details. Dark mode has a navy canvas with pale-blue paths, cream titles and vivid red impact particles. The short scene keeps its chart wash and large centered title. The long scene keeps its flight, impact and title sequence. Interrupted full playback resumes from the beginning on the next opening. Reduced motion keeps the shorter fade.

Glass controls use native Liquid Glass when available and a lighter frosted fallback elsewhere. Android and reduced transparency use opaque surfaces. Buttons compress with a short spring and recover on release. The navigation lens follows selection with a damped spring. Reduced motion removes these movements. Reading surfaces remain opaque.

The selected navigation lens uses a pale tint and blue content in light mode, preserving label contrast while the lens travels between tabs.

Every button uses a closed one-point outline of one color and a short soft shadow in both appearances. Compact text actions retain the same frame. Custom icon buttons, disclosures, calendar cells and photo controls use the shared control surface and edge tokens. Background dismiss targets remain visually transparent. The league overview includes a framed View leagues affordance.

Objective edit areas use a faint inset tint without a nested raised border or shadow. Main section spacing is 30 points. The Habits filters, creation action and objective list are grouped with 24-point internal spacing and thin dividers.

The fullscreen first-use introduction opens on deep navy with a checkmark that triggers a mint stock line. Setup uses a drawn ribbon and large blue, coral, and mint headings. After a successful save the intro fades over the live app. The user sets a name, schedule, and reward, then taps their habit checkbox in a Home-style row. A mint line draws upward as the fictional price counts up. Progress segments and a back control orient the user. Reduced motion shows the finished chart and price immediately.

Light-mode selected buttons use sky blue #BFDAFF with navy text. The cream canvas carries a broad cobalt splash anchored to the bottom-right corner; dark-mode selection and backdrop remain unchanged.

The subtle objective inset groups the title, kind and reward percentage in one edit target; completion stays separate.

The opening now uses an uppercase cobalt market headline, a cream lead and red market corrections. Base playback is 3.3 seconds. The middle-scene LETS GO button reserves its 56-point slot from scene entry, fades/rises after one second and uses a gentler press. Its exit follows the current scene; it never shifts the body copy when appearing.

Screen headings and the first content groups begin immediately, spaced 46 ms apart, with a gentle spring. Only standalone titles use a brief web blur. The opening cue lands with the first group. A saved habit or task completion lifts the objective card, pulses a gold outline and tint, and bumps the existing reward percentage. The checkmark springs into place, and Undo clears it. Relapse saves use the checkbox feedback alone. A Perfect day scene waits for the card reward. Reduced motion shows completed states immediately.

Perfect day keeps its cobalt chart and raised checkmark, with 300 ms more hold time (2.9 seconds total). Quit uses two chain links pulling apart with a small gold spark, followed by Quit complete and the objective name alone. Quit lasts 2.6 seconds and omits the footer hint. Both scenes use the current theme, dismiss on tap or back, and keep a still composition with reduced motion.
