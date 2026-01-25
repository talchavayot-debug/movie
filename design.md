# Highlight Video Maker - Design Document

## Overview

This mobile app creates curated highlight videos from user-uploaded photos and videos. The app is designed for activity organizers who want to provide memorable souvenirs to their clients.

## Screen List

### 1. Home Screen
The main entry point where users can create a new video project or view past projects.

### 2. New Project Screen
User enters the group/event title and uploads their logo (one-time setup, stored for future use).

### 3. Media Selection Screen
User selects photos and videos from their device gallery. Shows a grid of selected media with the ability to add/remove items.

### 4. AI Processing Screen
Loading screen showing progress as the AI filters and curates the media (blur detection, smile detection, similarity grouping).

### 5. Preview & Edit Screen
Shows the curated media list. User can:
- See which items were selected by AI
- Add back filtered items
- Remove unwanted items
- Reorder items

### 6. Music Selection Screen
User chooses background music from a built-in library or uploads their own track.

### 7. Video Generation Screen
Shows progress as the video is being rendered with all effects, transitions, and branding.

### 8. Final Preview Screen
User can watch the completed video, share it, or save it to their device.

## Primary Content and Functionality

### Home Screen
- Large "Create New Video" button
- List of recent projects (if any)
- Settings icon in header

### Media Selection Screen
- Grid view of device gallery
- Multi-select capability
- Counter showing selected items
- "Continue" button when items are selected

### Preview & Edit Screen
- Horizontal scrollable timeline of selected media
- Each item shows thumbnail with AI score indicator
- Drag to reorder
- Tap to remove
- "Add More" button to include filtered items
- Total duration indicator (must stay under 60 seconds)

### Music Selection Screen
- Built-in music library with preview
- Upload custom music option
- Selected track indicator

### Final Preview Screen
- Full-screen video player
- Share button
- Save to gallery button
- Create new video button

## Key User Flows

### Main Flow
1. User opens app → Home Screen
2. Taps "Create New Video" → New Project Screen
3. Enters title, confirms logo → Media Selection Screen
4. Selects photos/videos → AI Processing Screen
5. AI filters media → Preview & Edit Screen
6. User reviews/edits selection → Music Selection Screen
7. User picks music → Video Generation Screen
8. Video renders → Final Preview Screen
9. User shares/saves video

### Edit Flow (Post-Generation)
1. From Preview & Edit Screen
2. User adds/removes items
3. Taps "Regenerate" → Video Generation Screen
4. New video renders → Final Preview Screen

## Color Choices

Based on the sample video analysis (activity/sports theme with Hebrew branding "חדירות"):

| Color | Hex | Usage |
|-------|-----|-------|
| **Primary** | #2E7D32 | Main accent, buttons, active states (green like grass field) |
| **Secondary** | #FF5722 | Highlights, important actions (energetic orange) |
| **Background** | #FFFFFF (light) / #121212 (dark) | Screen backgrounds |
| **Surface** | #F5F5F5 (light) / #1E1E1E (dark) | Cards, elevated surfaces |
| **Text Primary** | #212121 (light) / #FFFFFF (dark) | Main text |
| **Text Secondary** | #757575 (light) / #B0B0B0 (dark) | Secondary text |

## Video Output Specifications

Based on sample video analysis:
- **Aspect Ratio:** 9:16 (Portrait/Vertical) - 720x960 or 1080x1920
- **Duration:** Maximum 60 seconds
- **Logo Placement:** Bottom-left corner as watermark (semi-transparent)
- **Intro:** 5 seconds with logo and title
- **Outro:** 5 seconds with logo on white background
- **Transitions:** Smooth dissolve/fade between clips
- **Image Duration:** ~2 seconds per image including transition
- **Video Speed:** 10x acceleration for video clips

## Mobile-First Design Principles

- **Portrait Orientation (9:16):** All screens optimized for one-handed use
- **Large Touch Targets:** Minimum 44x44pt for all interactive elements
- **Bottom Navigation:** Primary actions within thumb reach
- **Clear Visual Hierarchy:** Important actions prominently displayed
- **Progress Indicators:** Clear feedback during AI processing and video generation
