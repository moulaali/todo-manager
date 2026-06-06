# Simple Todo List Chrome Extension

A minimalist Chrome **side panel** extension for managing todos organized into sections (Work, Personal). Data is stored in `chrome.storage.local` and persists between sessions.

## Features

- Section-based todos (e.g. Work, Personal) with an always-visible input per section
- Add a todo by typing and pressing **Enter**
- Check a todo's checkbox to complete it (removes it + plays a confetti animation)
- Per-todo **priority bubble** (red / yellow / green) — click to cycle
- **Drag and drop** to reorder todos within a section, move them between sections, and reorder whole sections
- **Tools tab**: export todos to a JSON file and import (merges with existing data)
- Stored in `chrome.storage.local` (survives browser restarts; cleared on uninstall)

## Installation (Local)

1. Open Chrome and navigate to `chrome://extensions/`
2. Enable **Developer mode** (top-right toggle)
3. Click **Load unpacked**
4. Select the folder containing `manifest.json`
5. Click the extension's toolbar icon to open the **side panel**

## Files

- `manifest.json` - Extension config (Manifest V3): `sidePanel`, `storage`, `downloads` permissions + background service worker
- `background.js` - Opens the side panel when the toolbar icon is clicked
- `popup.html` - Side panel UI structure (tabs + sections container)
- `popup.css` - Styling (title banner, sections, priority bubbles, confetti, drag states)
- `popup.js` - All application logic (see below)

## Core Logic & Flow

### Data model
Todos are stored under a single `chrome.storage.local` key, `todoSections`, as an **ordered array of sections**:

```js
[
  { name: "Work",     todos: [ { text: "Task A", priority: "green" }, ... ] },
  { name: "Personal", todos: [ ... ] }
]
```

Using arrays (not objects) preserves the user's section and todo ordering for drag-and-drop. Priority is one of `red | yellow | green`.

### Startup flow (`popup.js`)
1. `DOMContentLoaded` fires → wire up tab switching and the confetti helper.
2. `chrome.storage.local.get(['todoSections'])` loads saved data.
3. **Migration**: legacy formats are upgraded in place —
   - old object-keyed sections → array of `{ name, todos }`
   - removed legacy sections (`Shopping`, `Other`) are filtered out
   - default sections (`Work`, `Personal`) are added if missing
   - `normalizeTodos()` converts plain-string todos → `{ text, priority }`
4. `renderSections()` paints the UI; every mutation re-saves and re-renders.

### Key functions
- **`saveData()`** — persists the current `sectionsData` to `chrome.storage.local`.
- **`normalizeTodos()`** — ensures every todo is a `{ text, priority }` object (backward compatibility).
- **`renderSections()`** — clears and rebuilds the DOM from `sectionsData`. For each section it builds a header, an always-visible input, and the todo list. For each todo it creates: a priority **bubble**, a **checkbox**, and a draggable **text span**. Wires up all per-element event handlers (priority cycle, complete, add, drag/drop).
- **`addTodo()`** (per section) — on Enter, pushes `{ text, priority: "green" }`, saves, re-renders.
- **`createConfetti()`** — spawns ~150 colored shapes that fall/fade when a todo is completed.

### Event flow
- **Add**: input `keypress` Enter → `addTodo()` → save → render.
- **Complete**: checkbox `change` → `createConfetti()` → `splice` the todo out → save → render.
- **Priority**: bubble `click` → cycle `red → yellow → green` → save → render.
- **Drag & drop**: payloads are tagged with a `type` (`"todo"` or `"section"`) so the nested todo and section handlers don't conflict; todo handlers call `stopPropagation()` to avoid the parent section's drag logic. On drop, items are `splice`d out of the source and inserted at the target index, then saved + re-rendered.
- **Export**: serialize `sectionsData` → `Blob` → `chrome.downloads.download()` as `todo-backup-<date>.json`.
- **Import**: read file → parse → normalize → **merge** by section name (dedupe todos by text) → save → render.

## Usage

1. Click the extension icon to open the side panel.
2. Type in a section's input and press **Enter** to add a todo.
3. Click the colored bubble to set priority (red/yellow/green).
4. Drag a todo to reorder it or move it to another section; drag a section to reorder sections.
5. Check a todo to complete it (and enjoy the confetti).
6. Use the **Tools** tab to export/import your list as JSON.
