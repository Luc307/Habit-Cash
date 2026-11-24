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

A sweeping curve joins a Night Ink header to an opaque reading surface. The wordmark and Tick sit at the upper left, Account sits at the upper right, and the page title sits inside the header. On Home, the live price serves as the heading, above the stock chart. The [approved redesign brief](docs/HABIT-CASH-REDESIGN-PROMPT.md) links the selected layout and character artwork.

## Colors

Cream is the light workspace color. Dark appearance uses a navy workspace and cream text. Both appearances use Night Ink for the header, Cool Blue for its chart and Tick's chest check, and Persimmon for Tick. Cobalt and pale blue identify actions. Gold identifies stock milestones. Warnings and losses use amber with clear labels. Overdue text uses the theme highlight. Category tiles keep muted tints in views that show category icons.

Appearance follows the device. When the device appearance is unavailable, local time selects light from 07:00 to 18:59. The status bar uses light content above the Night Ink header. Safety and privacy and account deletion use white reading surfaces with near-black text.

## Typography

Use the system typeface. The 17-point wordmark and 34–40-point page titles use weight 800. Home uses responsive 53–66-point tabular numerals. Main headings are 28/700 and subheadings are 21/700. Action titles use 16/600 and signed reward values use tabular figures. Chart axes use 12-point Arial.

## Layout

Header content and the workspace share a centered 624-point maximum width. Use 18-point gutters below 360 points and 26-point gutters at wider sizes. The header background and seam extend to the viewport edges. Back and Account have 44-point targets and sit below the safe area. Secondary screens keep their back action in the header.

Home uses a 141-point chart. Full detail charts use 58% of measured width, bounded to 196–246 points. The date arrows sit beside the 25-point Today title or selected date. Rows start at 70 points and grow for long names or enlarged text. Keep the name and type at left, the signed percentage at right, and the separate 48-point checkbox at the end.

## Elevation & Depth

Glass belongs on floating navigation, date controls, and applicable buttons. Supported iOS uses native Liquid Glass through `GlassSurface`. Web and older iOS use blur. Android and Reduce Transparency use opaque surfaces. The navigation lens follows selection with a damped spring and uses a warm tint. Reduced motion settles selection immediately.

## Shapes

Use the same asymmetric seam for the shared header and opening scenes. Fields, tiles, and ordinary buttons use a 16-point radius. The navigation surface uses a 32-point radius and a soft shadow. Date arrows sit directly on the workspace with 44-point targets. Back and Account are circular. Fine separators divide the flat Home list.

Tick's orange outline has a peaked back, a nose, two feet, and a small pale-blue chest check. The 24-point header icon, chart marker, and scene poses share that outline.

## Components

### Navigation and controls

Home, Plan, Progress, Goals, and Compete use icon-only tabs with accessible names and selected states. Compete keeps unread counts and accessible notices. The existing Expo Router tab navigator keeps route handling, current-tab behavior, and horizontal gestures in nested content. Floating navigation is at most 592 points wide, sits at least 12 points from the sides, and clears the bottom safe area. Keyboard show and hide events control bar visibility.

Shared buttons are at least 52 points high, compact buttons 44, and fields 56. Controls use a single border and a soft shadow. Buttons compress slightly on press. Compact home rows preserve the separate edit, check-off, undo, and relapse actions, and read-only dates retain their disabled state.

### Home and Progress

Home shows the full history of the displayed run in a compact chart with a light horizontal grid. The plot preserves the oldest and newest points and the extremes within each time bucket. The live value retains its accessible label. A single arrow leads to stock detail. The next goal and amount to go sit below the chart. Stock detail keeps the range, scale, inspection, and milestone controls. Progress gives the activity streak its own space and uses a 58-point count. The stock chart sits below daily progress. Full charts default to 7D and also offer 1D, 30D, and 90D. The chart can expand its scale by up to 12% for a nearby goal. Axis labels round to whole numbers and inspection retains precision.

Overdue tasks lead Today's list and show Overdue beside the type. Other objectives group by Task, Habit, and Quit, with descending percentages within each kind. Habit rows show their reward including the unlocked boost. Home's missed-day message appears for five seconds.

The saved checkbox and the accessible confirmation come first. When the row and chart are visible, Tick leaves his wordmark perch, pauses above the checked row, then climbs to the chart endpoint. The price, gain, chart, and remaining goal amount settle together over 680 ms. A persimmon line marks the rise from the prior price. Tick holds the landing briefly before returning. Tick's overlay passes touches through. Scroll, date and route changes, resize, backgrounding, or a newer stock transition can stop the hop. Reduced motion shows the saved result directly. Undo, relapse, and material price dips use a brief steadying pose. Tick rests at the wordmark on Account and Compete. Idle movement pauses when the screen is inactive or reduced motion is enabled.

Daily progress uses a seven-column grid up to 252 points wide with the first date determining weekday order. Blue checks mark completed days, a dash marks missed days, and a flag marks the finish date.

### Plan, Goals, and Account

Plan keeps category filters, creation, and the category icon on standard objective cards. The task date picker uses an inline calendar with weeks beginning on Monday. It retains month controls, Today, and No date.

Goals lets users switch between personal goals. Each goal shows its Monday–Sunday check-in strip, linked habits, and stock contributions. Optional numeric targets use the inline amount editor. The stock detail page shows the next stock milestone and its rewards below the chart.

Account uses divided settings rows with switches. Safety and privacy groups policy links, backups and sync, community safety, account actions, and help. Policy links use underlined text.

### Community and Ranked

Community lobbies keep the round name, phase, duration, selectable invite code, and player roster. Avatars come before names, with league and host details below. The current player uses the reading surface. Active rounds put the countdown above the chart and sort standings by growth with right-aligned percentages. Community charts use a solid local line and muted dashed opponent lines. Results reveal round information, finish, stock change, standings, and the growth chart in order over 2.1 seconds. Exit stays available throughout and clears the safe area. Reduced motion shows the sections together.

Ranked keeps the league emblem and rating in a progress ring. The league overview opens in an 88%-height bottom sheet with a dimmed backdrop, drag handle, spring return, and reduced-motion handling. Active rounds group Leaderboard, Your objectives, and Feed with dividers and consistent headings. The evidence sheet keeps camera and photo library options, a preview, and one upload action. Objective rows distinguish completed actions awaiting a photo, accepted photos, and removed credit. Feed posts show the player and objective above the photo, with completion and upload timestamps and a reversible flag count in the footer. Two flags dim the evidence. Competition and result charts display percentages.

### Scenes and previews

The first-use scene shows a check landing and Tick taking his first step beside the rising line. The practice check-in moves Tick with fictional stock. The daily and short openings use a plotted line on Night Ink and exit through the same curved join as the app header. The existing skip and resume rules apply.

Perfect day shows Tick's planted pose. The stock milestone scene uses a climbing pose and displays the earned title and reward. Quit keeps the releasing links, objective name, and earned percentage. Personal progress scenes wait while Account or competition is open. Reduced motion keeps the poses still.

Use `/intro-preview` for the full opening and `/introduction-preview` for first use. On web, keys 5 and 6 preview the full and short openings. Shift+C previews Perfect day and Shift+Q previews Quit. These previews leave saved check-ins and awards alone.
