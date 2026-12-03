# Filestash Video Player
 
A custom video player plugin for [Filestash](https://github.com/mickael-kerjean/filestash) that replaces the built-in player. It works with mouse, keyboard and touch, for desktop and mobile.
 
## Features
 
- Show controls like a video player
- Acts like a video player
- Looks nice (Probably)
 
### Touch
 
- Tap the center of the video to play or pause
- Double-tap the left or right side to seek (keep tapping to add more)
- The volume slider is hidden on touch devices, since they use hardware volume buttons
 
### Keyboard
 
| Key | Action |
| --- | --- |
| `Space` | Play / pause |
| `←` / `→` | Seek |
| `M` | Mute |
| `F` | Fullscreen |
 
## Installation
 
This is a Filestash **runtime plugin**: a ZIP file that Filestash loads at startup.
 
1. Copy the ZIP into the `plugins/` directory of your Filestash installation. Don't unzip.
2. Restart Filestash.
3. Open `/about` to check that the plugin is loaded.
