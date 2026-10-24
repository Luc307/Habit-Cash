# Visual design

## Overview
Clean, smooth, dark blue/white/black interface, following the right half of .impeccable/approved-glass.png. This is a fixed dark identity, independent of device appearance. Preserve existing screens, information and behavior. No slogans, scoreboards or additional features. The reference contains illustrative data, not required copy; it sets visual direction rather than proving an exact implementation match.

## Colors
Background #030F1B, surface #0C1927, text #F5F8FF, secondary #AAC4E6, divider #233B53, chart grid #19344F, accent #2C89FF, glass tint rgba(15,31,52,0.52). Cool silver highlights and cobalt edges provide depth. User-selected category colors remain supported and are adjusted for readable contrast on reading surfaces.

Objective and category color choices use distinct orange (#FFB994), yellow (#FFE08A), blue (#409BC4), purple (#BEB0FF), mint (#80FFE8), and pink (#FFA9CE). Previously saved colors remain valid and appear as a selected saved swatch when editing. Action cards resolve item color, category preference, then category default. Borders and emoji badges preserve the selected hue; reward text and checkbox colors use the existing 4.5:1 readability adjustment against the reading surface. New objectives follow the category default until a color is explicitly selected. Color swatches use solid fills, a selection outline, a check, and accessible color names.

## Typography
Shared system font. Page titles are bold (800), up to 54 with letter spacing -2.2; back-page titles use 42 with letter spacing -1.4. Home stock uses responsive tabular numerals capped at 66, letter spacing -2, and no whitespace after the currency symbol. Headings use 28/700, subheadings 21/700, body 16 with line height 25, and secondary text 13 with line height 20. Goal hints use 20/700 with 14-point supporting text and line height 22. Action titles and tabular values use 16/600. Navigation labels use 12, reduced to 10 below a viewport width of 360. Chart axes use Arial at 12.

## Layout
Content width at most 624, horizontal padding 24, section spacing 26. Standard content has top padding 84 and bottom padding 132; back pages use top padding 24. Reading tiles use padding 22; action cards use padding 12 and minimum height 76. Home groups action rows with gap 12. Long lists scroll with clearance beneath the last row for floating navigation. Floating navigation is at most 592 wide, with side margins of at least 12 and bottom clearance of the safe-area inset or 12, whichever is greater. Chart geometry follows its measured width, with height clamped between 196 and 246.

## Elevation & Depth
Glass belongs to navigation, date controls, account control and buttons. Reading surfaces use opaque theme surfaces. Compatible iOS uses native Liquid Glass; web and other iOS devices use blur at intensity 55. Android uses an opaque theme-surface tint fallback. SVG layers add a shaded body, bright optical rim, inner outline and cobalt refraction; selected lenses intensify the blue at the upper left. On iOS, reduced transparency switches to opaque surfaces and omits these optical layers. Floating navigation has a soft shadow. Charts use a faint gradient area, dashed grid, rounded accent line and glowing endpoint.

## Shapes
Reading surface, field and button radius 16, default glass radius 28, floating navigation radius 38, active tab radius 31 with an inner glass lens radius 30. Home date controls use radius 24. Category icons sit inside a tinted square with radius 12, a fine border and inset highlight. Borders and cool silver neutrals define surfaces gently.

## Components
Shared buttons have a minimum height of 52; fields have a minimum height of 56. Selected buttons use the theme accent for text and border. Quiet buttons use transparent surfaces; buttons with an explicit background omit the glass layer. Disabled buttons reduce opacity to 0.45 and pressed buttons to 0.65.

Category symbols use native emojis: 💪 Strength, 💡 Intelligence, 📖 Focus, and 🛡️ Discipline. Action cards retain existing content, editing and completion behavior; completed rows retain full opacity. Objective checkbox borders and checked fills use the readable objective color; checks use the dark background color. Disabled and pressed checkbox controls retain their opacity feedback. The active floating tab uses the selected glass lens with #91C6FF content. Tabs have a minimum height of 60 and hide when the keyboard opens.

Dark browser captures named dark-match*.png are pending visual review. Earlier light captures do not validate this revision. Native iOS/Android appearance and real optical behavior remain unverified and require a development build and device review.

## Do's and Don'ts
- Reuse shared theme and components across pages.
- Keep generous spacing, readable content and existing product behavior.
- Follow the dark right half of the approved reference across pages.
- Preserve saved category colors and apply the existing readability adjustment where used.
- Do not add slogans, scoreboards or features as part of visual work.
- Do not treat the reference image's illustrative data as required copy.

Home goal hints preserve the milestone name, reward explanation and remaining amount. Chart height responds to width at 0.58, bounded to 196-246.

Task dates use an expandable inline calendar shared across web, iOS, and Android. Weeks start on Monday. Month controls, Today, and No date support selection without typing. Selected dates use a border and fill; today uses a border. Date calculations use UTC calendar days to avoid time-zone and daylight-saving shifts. Native device appearance remains unverified.
