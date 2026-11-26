---
name: Habit Cash
description: A local-first tracker with a fictional stock chart.
colors:
  night-ink: "#141E3D"
  cream: "#FCF5EE"
  cool-blue: "#D7EFFF"
  persimmon: "#FF5C34"
  stock-gain-text: "#FFB89E"
  header-text: "#FFF9F1"
  header-control: "#233054"
  header-control-border: "#6F809E"
  light-text: "#182741"
  light-surface: "#FFFBF3"
  light-action: "#234FBD"
  dark-workspace: "#101A2D"
  dark-surface: "#182741"
  dark-text: "#F8F0E1"
  dark-action: "#88ACFF"
  light-tab-lens: "#FFE2D6"
  dark-tab-lens: "#613B39"
typography:
  wordmark:
    fontFamily: system-ui
    fontSize: "17px"
    fontWeight: 800
  body:
    fontFamily: system-ui
    fontSize: "16px"
    lineHeight: "25px"
  secondary:
    fontFamily: system-ui
    fontSize: "13px"
    lineHeight: "20px"
rounded:
  reading-surface: "16px"
  date-control: "24px"
  navigation: "32px"
spacing:
  compact-gutter: "18px"
  gutter: "26px"
  workspace-gap: "24px"
---

# Visual design

## Overview

A single canvas joins the Night Ink header to the reading surface. Its wave travels left to right without resetting during navigation. The boundary follows the height of the active header and the scroll position. Returning to Home expands the dark chart area. Leaving Home brings the wave to the new header height while the next page rises. The wordmark sits at the upper left and Account at the upper right. Home leads with the live stock price above the stock chart.

## Colors

Cream is the light workspace color. Dark appearance uses a navy workspace and cream text. Both appearances use Night Ink for the header, Cool Blue for its chart, and Persimmon to mark stock gains. Cobalt and pale blue identify actions. Gold identifies stock milestones. Warnings and losses use amber with clear labels. Overdue text uses the theme highlight. Category tiles keep muted tints in views that show category icons.

The return opening uses the same workspace and Night Ink as the app. The white title (#FFFFFF) uses a Night Ink edge for contrast on cream.

Appearance follows the device. When the device appearance is unavailable, local time selects light from 07:00 to 18:59. The status bar uses light content above the Night Ink header. Safety and privacy and account deletion use a white page with black text, simple dividers and underlined actions.

## Typography

Use the system typeface. The 17-point wordmark and 34–40-point page titles use weight 800. Home uses responsive 53–66-point tabular numerals. Main headings are 28/700 and subheadings are 21/700. Action titles use 16/600 and signed reward values use tabular figures. Chart axes use 12-point Arial.

## Layout

Header content and the workspace share a centered 624-point maximum width. Use 18-point gutters below 360 points and 26-point gutters at wider sizes. The header background and seam extend to the viewport edges. Back and Account have 44-point targets and sit below the safe area. Secondary screens keep their back action in the header.

Home uses a 141-point chart. Full detail charts use 58% of measured width, bounded to 196–246 points. The date arrows sit beside the 25-point Today title or selected date. Rows start at 70 points and grow for long names or enlarged text. Keep the name and type at left, the signed percentage at right, and the separate 48-point checkbox at the end.

## Elevation & Depth

The canvas is the background layer. Text, charts, and tables use the foreground directly, with aligned columns and thin dividers between groups. Interactive controls sit above the content. Use a translucent glass capsule with a bright rim, directional reflection and press response. Cobalt marks the active tab, the current mode and a screen’s main action. Use the native clear or tinted regular glass effect on supported iOS. The web uses a translucent backdrop and specular edges. Android and Reduce Transparency use opaque neutral surfaces. Reduced motion settles selection immediately. Tick occupies a character layer above the interface.

## Shapes

The divider is shared by the opening and the app. Fields use an underline and an inline label or error. Confirmations reveal text and actions within the current section. Buttons use capsules. Icon controls use circles with 44-point targets. Navigation uses one floating capsule and a sliding selection lens. Fine separators divide the flat Home list.


## Components

### Navigation and controls

Home, Plan, Progress, Goals, and Compete use labeled icon tabs with accessible names and selected states. Compete keeps unread counts and accessible notices. The existing Expo Router tab navigator keeps route handling, current-tab behavior, and horizontal gestures in nested content. Floating navigation is at most 426 points wide, sits at least 12 points from the sides, and clears the bottom safe area. Keyboard show and hide events control bar visibility.

Shared buttons are at least 52 points high, compact buttons 44, and fields 56. Controls use a single border and a soft shadow. Buttons compress slightly on press. Compact home rows preserve the separate edit, check-off, undo, and relapse actions, and read-only dates retain their disabled state.

### Home and Progress

Home shows the full history of the displayed run in a compact chart with a light horizontal grid. The plot preserves the oldest and newest points and the extremes within each time bucket. The live value retains its accessible label. A single arrow leads to stock detail. The next goal and amount to go sit below the chart. Stock detail keeps the range, scale, inspection, and milestone controls. Progress centers the 58-point activity streak count and flame. The stock chart sits below daily progress. Full charts default to 7D and also offer 1D, 30D, and 90D. The chart can expand its scale by up to 12% for a nearby goal. Axis labels round to whole numbers and inspection retains precision.

Overdue tasks lead Today's list and show Overdue beside the type. Other objectives group by Task, Habit, and Quit, with descending percentages within each kind. Habit rows show their reward including the unlocked boost. Home's missed-day message appears for five seconds.

The saved checkbox and accessible confirmation come first. After a successful check-in, the price, gain, chart, and remaining goal amount settle together over 680 ms. A persimmon line marks the rise from the prior price. Reduced motion shows the saved result directly.

Tick perches beside the Habit Cash wordmark. A saved habit or task on Home opens a full-screen scene after the checkbox confirms. Tick crouches, catches the checkmark echo, climbs as the actual stock gain appears, then holds his landing. The opening save of the day gets a longer scene. Later check-ins use a quicker version. Continue returns to Home at any point. An earned stock milestone or Perfect day joins that save’s scene. Undo and relapse use a brief steady expression. On a return after a missed day, Tick takes two small steps as Home offers one manageable habit.

Progress lets Tick ride the selected chart point and shows one weekly reflection from previously recorded plan days. The stock milestone scene gives Tick a large launch and landing framed by two expanding rings and a short burst. Intro, Perfect day, and Quit scenes use the same silhouette with distinct poses. Reduced motion uses still expressions and regular chart feedback.

Daily progress uses a seven-column grid up to 252 points wide with the first date determining weekday order. Blue checks mark completed days, a dash marks missed days, and a flag marks the finish date.

### Plan, Goals, and Account

Plan keeps category filters and the category icon on standard objective cards. Create is a tall, centered orange glass button. The task date picker uses an inline calendar with weeks beginning on Monday. It retains month controls, Today, and No date.

Goals gives the primary personal goal a full-width overview with its amount target or weekly check-in count. Other goals sit in a vertical list below. Each goal opens a detail screen with the Monday–Sunday check-in strip, linked habits, stock contributions, the optional amount editor, and the primary-goal action. The stock detail page shows the next stock milestone and its rewards below the chart.

Account uses divided settings rows with switches. Safety and privacy groups policy links, backups and sync, community safety, account actions, and help. Policy links use underlined text.

### Community and Ranked

Compete centers the Community and Ranked selector. Community gives the round name the largest type and centers its status, duration, and countdown. Space and dividers separate the invite and roster. Avatars come before names, with league and host details below. The invite code and roster sit directly on the workspace. Thin rules separate rows, and cobalt identifies the current player. Active rounds put the countdown above the chart and sort standings by growth with right-aligned percentages. Community charts use a solid local line and muted dashed opponent lines. Results reveal round information, finish, stock change, standings, and the growth chart in order over 2.1 seconds. Exit stays available throughout and clears the safe area. Reduced motion shows the sections together.

Ranked centers a large league progress ring and puts the league name ahead of the Elo rating. The league overview opens in an 88%-height bottom sheet with a dimmed backdrop, drag handle, spring return, and reduced-motion handling. Active rounds group Leaderboard, Your objectives, and Feed with dividers and consistent headings. The evidence sheet keeps camera and photo library options, a preview, and one upload action. Objective rows distinguish completed actions awaiting a photo, accepted photos, and removed credit. Feed posts show the player and objective above the photo, with completion and upload timestamps and a reversible flag count in the footer. Two flags dim the evidence. Competition and result charts display percentages.

### Scenes and previews

First use opens on a large Tick. He crouches, catches a checkmark, and climbs the rising chart. In the practice check-in he rides the line while the fictional stock value changes. The return opening starts with moving dark waves at the top and bottom around the workspace. Tick hops into the center, lands under “Safe Yourself!”, then shrinks toward the Home wordmark as the waves open. The two edges share a phase and settle into the Home boundary as sections appear. Reduced motion shows static Tick poses and a short fade.

Perfect day shows a checkmark. The stock milestone scene displays the earned title and reward. Quit keeps the releasing links, objective name, and earned percentage. Personal progress scenes wait while Account or competition is open.

Use `/intro-preview` for the return opening and the saved check-in scene. Use `/introduction-preview` for first use. On web, 5 previews the return opening. Shift+M previews a stock milestone, Shift+C previews Perfect day, and Shift+Q previews Quit. These previews leave saved check-ins and awards alone.
