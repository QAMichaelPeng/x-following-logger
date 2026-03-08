# X Following Logger

A Tampermonkey userscript that collects and exports followed accounts from X.com following pages.

## Installation

1. Install the [Tampermonkey](https://www.tampermonkey.net/) browser extension
2. Click **[Install Script](https://raw.githubusercontent.com/QAMichaelPeng/x-following-logger/main/x-following-logger.user.js)** — Tampermonkey will prompt you to install it automatically

## Usage

1. Navigate to any X following page, e.g. `https://x.com/username/following`
2. A blue **"Output Following Users (0)"** button appears in the bottom-right corner
3. Scroll down through the list — accounts are collected automatically as they load into the DOM
4. The count in the button updates in real time
5. Click the button to download a JSON file

## Output

**Filename:** `<username>_following_<timestamp>.json`

```json
[
  {
    "name": "Andrej Karpathy",
    "handle": "@karpathy",
    "verified": true,
    "description": "I like to train large deep neural nets. Previously Director of AI @ Tesla, founding team @ OpenAI, PhD @ Stanford.",
    "icon": "https://pbs.twimg.com/profile_images/..."
  }
]
```

| Field | Description |
|-------|-------------|
| `name` | Display name |
| `handle` | @username |
| `verified` | Blue checkmark status |
| `description` | User bio/description (e.g. "I like to train large deep neural nets...") |
| `icon` | Avatar image URL from X's CDN |

## Notes

- Works on both `x.com` and `twitter.com`
- Duplicates are automatically deduplicated by handle
- Scroll to the bottom of the following list before exporting to capture all accounts
- Uses `MutationObserver` + scroll listener to detect lazily loaded accounts
