# Project TODO

## Core Features
- [x] Home screen with create new video button
- [x] New project screen with title input
- [x] Media selection screen with gallery picker
- [x] AI processing screen with progress indicator
- [x] Preview & edit screen with media timeline
- [x] Music selection screen
- [x] Video generation screen with progress
- [x] Final preview screen with share/save options

## AI Features
- [ ] Blur detection for filtering low-quality images
- [ ] Smile detection for prioritizing happy moments
- [ ] Similarity grouping (max 3 similar images in sequence)
- [ ] Activity/interest detection

## Video Processing
- [ ] 10x video acceleration
- [ ] 9:16 vertical format conversion
- [ ] Smooth transitions between clips
- [ ] 2-second image display duration
- [ ] 60-second maximum video length
- [ ] Dynamic duration adjustment when over limit

## Branding
- [ ] Logo upload and storage (one-time setup)
- [ ] 5-second intro with logo and title
- [ ] Semi-transparent watermark throughout video
- [ ] 5-second outro with logo on white background

## Music
- [ ] Built-in music library
- [ ] Custom music upload option
- [ ] Music preview before selection
- [ ] Auto-trim music to video length

## Post-Generation Editing
- [ ] Add/remove media items after AI filtering
- [ ] Reorder media items
- [ ] Regenerate video with updated selection

## App Setup
- [x] Generate custom app logo
- [x] Update app branding in config
- [x] Tab navigation setup
- [x] Theme colors configuration

## Bugs
- [x] Fix media selection/upload not working
- [x] Integrate user's custom logo (Charirat) for intro, outro, and watermark

## Video Processing
- [x] Install FFmpeg on server
- [x] Create video processing API endpoint
- [x] Implement intro with logo (5 seconds)
- [x] Implement image slideshow with transitions (2 sec per image)
- [x] Implement video speed-up (10x)
- [x] Add watermark logo (bottom-right, transparent)
- [x] Implement outro with logo on white background (5 seconds)
- [x] Add background music support
- [x] Enforce 60-second max duration
- [x] Connect mobile app to video processing API

## Enhancements
- [x] Add random transitions between clips (fade, slide, zoom, wipe, etc.)
- [x] Change max video duration from 60 to 75 seconds
- [x] AI auto-selects best photos that fit within time limit (not all photos)
- [x] Keep rejected photos available for manual swap
- [x] Allow shorter videos if not enough good photos
- [x] Add drag-and-drop reordering for photos in the video
- [x] Add video preview simulation before final generation (intro, slideshow with transitions, outro)
- [x] Update app colors to Charirat brand (green and brown)
- [x] Add per-photo transition selection (choose transition for each photo individually)
