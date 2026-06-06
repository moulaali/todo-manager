# Simple Todo List Chrome Extension

A simple Chrome extension for managing your todo list. Check off items to remove them.

## Features

- Add new todos
- Check off todos to remove them
- Todos are saved in localStorage (persist between sessions)
- Clean, simple interface

## Installation (Local)

1. Open Chrome and navigate to `chrome://extensions/`
2. Enable "Developer mode" using the toggle in the top right corner
3. Click the "Load unpacked" button
4. Select the folder containing these files (the folder with manifest.json)
5. The extension will now appear in your extensions list
6. Click the extension icon in your browser toolbar to open the todo list

## Files

- `manifest.json` - Extension configuration
- `popup.html` - Popup UI structure
- `popup.css` - Popup styling
- `popup.js` - Todo functionality
- `icon16.png`, `icon48.png`, `icon128.png` - Extension icons (placeholder files)

## Usage

1. Click the extension icon to open the todo list
2. Type a todo item in the input field
3. Click "Add" or press Enter to add the todo
4. Check the checkbox next to a todo to remove it

## Customizing Icons

The current icon files are placeholders. To add custom icons:
- Create PNG images at 16x16, 48x48, and 128x128 pixels
- Replace the placeholder files with your custom icons
