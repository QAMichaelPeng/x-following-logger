# X Following Logger

## Project Overview

A Tampermonkey userscript that scrapes and exports followed accounts from X.com following pages. No API access required — works by observing the live DOM.

## Key Files

- `x-following-logger.user.js` — the userscript (single file, no build step)
- `README.md` — installation and usage docs

## Script Architecture

- **`parseUserCell(cell)`** — extracts user data from a `[data-testid="UserCell"]` DOM element
  - Handle: from profile link `href` (e.g. `/karpathy` → `@karpathy`)
  - Name: first non-handle leaf `<span>` inside the profile anchor
  - Verified: checks `[data-testid*="icon-verified"]` and related selectors
  - Icon: `img[src*="profile_images"]` src attribute
  - Description: first visible `div[dir="auto"]` outside the User-Name block and not inside a nested button
- **`scanPage()`** — queries all `UserCell` elements and collects new ones into a `Map` keyed by handle
- **`startObserver()`** — `MutationObserver` + scroll listener, debounced at 200ms
- **`exportJSON()`** — downloads collected users as a timestamped JSON file
- **`waitForContent()`** — retries up to 30 times (500ms apart) for React hydration before initializing

## DOM Quirks

- The entire `UserCell` is a `<button>` — bio lives inside it but so does a hidden aria-describedby div
- Skip `getComputedStyle(el).display === 'none'` elements (aria-describedby div)
- Skip elements whose `closest('button')` is NOT the UserCell button itself (avoids Follow/Unfollow pill text)
- Bio divs use `dir="auto"`; name/handle/button labels use `dir="ltr"`

## Output Format

```json
[
  {
    "name": "Andrej Karpathy",
    "handle": "@karpathy",
    "verified": true,
    "description": "I like to train large deep neural nets...",
    "icon": "https://pbs.twimg.com/profile_images/..."
  }
]
```

## Distribution

Installed via Tampermonkey by opening the raw GitHub URL — no copy/paste needed.
