# Visual design

## Overview
Clean, smooth, dark blue/white/black interface, following the right half of .impeccable/approved-glass.png. Automatic appearance follows device settings first. If unavailable, local device time selects light from 07:00 to 18:59 and dark from 19:00 to 06:59. Appearance is automatic only; old saved manual overrides are ignored. Preserve existing screens, information and behavior. No slogans, scoreboards or additional features. The reference contains illustrative data, not required copy; it sets visual direction rather than proving an exact implementation match.

## Colors
Background #030F1B, surface #0C1927, text #F5F8FF, secondary #AAC4E6, divider #233B53, chart grid #19344F, accent #2C89FF, glass tint rgba(15,31,52,0.52). Cool silver highlights and cobalt edges provide depth. User-selected category colors remain supported and are adjusted for readable contrast on reading surfaces.

Objective and category color choices use distinct orange (#FFB994), yellow (#FFE08A), blue (#409BC4), purple (#BEB0FF), mint (#80FFE8), and pink (#FFA9CE). Previously saved colors remain valid and appear as a selected saved swatch when editing. Action cards resolve item color, category preference, then category default. Borders and emoji badges preserve the selected hue; reward text and checkbox colors use the existing 4.5:1 readability adjustment against the reading surface. New objectives follow the category default until a color is explicitly selected. Color swatches use solid fills, a selection outline, a check, and accessible color names.

Light mode uses pearl background #F1F4F8, reading surface #FCFDFE, ink #162A40, secondary #526780, divider #D6E0EB, grid #DCE5EF, accent #1766CE and milk glass rgba(255,255,255,0.64). Selected glass lenses use pale blue with blue content. A single bright optical rim and blue refraction give controls a soft liquid edge. Light glass omits the inset outline; glass buttons omit the extra outer border. Selected lenses use a stronger blue refraction.

## Typography
Shared system font. Page titles are bold (800), up to 54 with letter spacing -2.2; back-page titles use 42 with letter spacing -1.4. Home stock uses responsive tabular numerals capped at 66, letter spacing -2, and no whitespace after the currency symbol. Headings use 28/700, subheadings 21/700, body 16 with line height 25, and secondary text 13 with line height 20. Goal hints use 20/700 with 14-point supporting text and line height 22. Action titles and tabular values use 16/600. Navigation labels use 12, reduced to 10 below a viewport width of 360. Chart axes use Arial at 12.

## Layout
Content width at most 624, horizontal padding 24, section spacing 26. Standard content has top padding 84 and bottom padding 132; back pages use top padding 24. Reading tiles use padding 22; action cards use padding 12 and minimum height 76. Home groups action rows with gap 12. Long lists scroll with clearance beneath the last row for floating navigation. Floating navigation is at most 592 wide, with side margins of at least 12 and bottom clearance of the safe-area inset or 12, whichever is greater. Chart geometry follows its measured width, with height clamped between 196 and 246.

## Elevation & Depth
Glass belongs to navigation, date controls, account control and buttons. Compatible iOS uses native Liquid Glass. Earlier iOS and web use blur for unselected controls. Android and iOS Reduce Transparency use opaque theme surfaces. Floating navigation has a soft shadow and uses a single selected fill. Home groups the stock value and chart on one raised reading surface with a chevron to open stock goals. Charts use a faint gradient area, dashed grid, rounded accent line and glowing endpoint. Goal markers use #FFD980 in dark mode and high-contrast amber #94600B at 1.8px in light mode; goal labels use weight 600.

## Shapes
Reading surface, field and button radius 16, default glass radius 28, floating navigation radius 38, active tab radius 31 with an inner glass lens radius 30. Home date controls use radius 24. Category icons sit inside a tinted square with radius 12, a fine border and inset highlight. Borders and cool silver neutrals define surfaces gently.

## Components

Home keeps the account control at the top right. Appearance follows device settings, with local daytime as fallback. Device appearance changes update live; local time refreshes while active and on foreground. Status bar content follows the resolved theme.
Shared buttons have a minimum height of 52; fields have a minimum height of 56. Selected buttons use the theme accent for text and border. Quiet buttons use transparent surfaces; buttons with an explicit background omit the glass layer. Disabled buttons reduce opacity to 0.45. Glass buttons keep one stable optical rim during presses.

Category symbols use native emojis: 💪 Strength, 💡 Intelligence, 📖 Focus, and 🛡️ Discipline. Action cards retain existing content, editing and completion behavior; completed rows retain full opacity. Objective checkbox borders and checked fills use the readable objective color; checks use the dark background color. Disabled and pressed checkbox controls retain their opacity feedback. The active floating tab uses the selected glass lens with #91C6FF content. Tabs have a minimum height of 60 and hide when the keyboard opens.

Light-mode Home and Habits were reviewed in a 390px mobile browser viewport; Home was also reviewed at desktop width. The saved selection was checked after reload. These checks do not validate native optical behavior. Native iOS/Android appearance and real optical behavior remain unverified and require a development build and device review.

## Do's and Don'ts
- Reuse shared theme and components across pages.
- Keep generous spacing, readable content and existing product behavior.
- Preserve the approved dark identity and use the pearl palette for light mode across pages.
- Preserve saved category colors and apply the existing readability adjustment where used.
- Do not add slogans, scoreboards or features as part of visual work.
- Do not treat the reference image's illustrative data as required copy.

Home goal hints preserve the milestone name, reward explanation and remaining amount. Chart height responds to width at 0.58, bounded to 196-246.

Task dates use an expandable inline calendar shared across web, iOS, and Android. Weeks start on Monday. Month controls, Today, and No date support selection without typing. Selected dates use a border and fill; today uses a border. Date calculations use UTC calendar days to avoid time-zone and daylight-saving shifts. Native device appearance remains unverified.

Home orders objectives by Task, Habit, then Quit, with descending percentages within each kind. Habit rows show a combined reward including the unlocked rank boost; creation keeps the base percentages. Home charts show the latest 36 hours. Tracking defaults to 7D and also offers 1D, 30D and 90D. Auto scales fit the observed range with 8% padding; goal markers never expand the range. Navigation changes tabs only through buttons. Horizontal category filters retain their own scroll gestures.

Competition results show community name, round information, personal finish, stock change and final standings, then the growth chart. Subtle dividers separate those groups. Sequential reveals settle within 2.1 seconds: community, finish heading, a gently scaling rank, outcome, stock change, individual standings, then the chart. Reduced motion shows everything immediately. Exit remains available throughout, fades out in 160ms and has 28 points of bottom clearance in addition to safe area. No replay, details, duplicate standings or chart mode controls appear in this scene. All chart Y-axis labels round to whole numbers; chart geometry, endpoint labels and inspection values retain their precision.


## Community and ranked Competitive

The existing round screen is Community. The idle Competitive page has two elements: a centred winged league emblem inside a progress ring, with rating and division beneath; and a saturated blue Find match button with a trophy, arrow and subtle press scale. There is no challenge selector or rules disclosure. Matchmaking uses one shared queue. The league opens an 88%-height bottom sheet with the Home sheet's dimmed backdrop, rounded top corners, drag handle, spring return and reduced-motion behaviour. It shows the current rank, stacked league sections, division thresholds and reached/locked indicators. Recent matches and independent review actions sit inside the sheet. Active match screens use a compact league row and preserve photo submission and review. The emblem uses mirrored faceted vector wings, with bronze, silver-blue, gold, mint and violet palettes. Existing system typography, themed surfaces, glass navigation and spacing remain shared. Five navigation items use 10-point labels below 400px.

Competitive lobbies place a centred large countdown and localized start date beneath the page title, followed by a simple player table. Active rounds show the localized ending date and total hours left. The shared Community chart and leaderboard precede objectives. Each objective uses the standard habit/task card with category icon, name, kind, reward and camera control, replaced by an uploaded thumbnail. The feed uses subtle bordered posts with a large image, separate completion/upload dates, and a reversible flag counter out of two. Two flags dim evidence; undo stays available. Search helper copy sits inside the full-width Find opponents button, to the right of its label. Competitive has a white 1 on a red circle until the received round opens. Rating labels use Elo.

The active Competitive page separates Leaderboard, Your objectives and Feed with simple divider lines and identical 21-point subheadings. Scheduled habits and unfinished tasks are prefilled with muted colors and working camera controls. Completed rows restore their category color and say Completed with a photo still needed; uploaded rows say Counts in competition and keep their color. Each camera icon opens camera/upload choices. Uploading an unchecked objective completes it. Rejected evidence shows Credit removed. Feed posts use one player/objective header, one image, and one footer containing each completion/upload timestamp once. The feed ends the user-facing round content, followed only by Developer tools. All progress, including developer simulations and recent results, uses percentages.

Community lobbies use a left-aligned round name, compact phase and duration row, and a bordered invite surface with a selectable code and copy feedback. The player roster places avatars first, league and host details below names, and highlights the current player with the reading surface. Active rounds feature a centred countdown above the existing chart, followed by growth-sorted standings with right-aligned percentages. Start round is a full-width accent action; Leave community is a quiet action retaining its confirmation. Existing round rules and test-mode disclosure remain unchanged. Community lobby and active-round layouts were reviewed with synthetic data at phone widths; native device rendering remains unverified.
Community entry keeps a centred community emblem, a saturated Create community action and a glass Join with code action. Round rules expand inline and contain Developer tools while no community is joined. The default entry fits 320×667 and 390×844 browser viewports with rules collapsed. Joined rounds use 40-point section spacing, more generous player rows and subtle dividers below the header and chart and above round actions. Expanded rules, larger accessibility text and joined rounds can scroll.

Competitive photo selection and review stay in one compact bottom sheet with a close icon, two source choices, a tappable image preview and one primary upload action. The objectives list keeps its original height while the sheet is open; no inline Cancel or Choose another photo buttons are added.
