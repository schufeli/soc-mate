<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/assets/logo-dark.svg">
    <img src=".github/assets/logo.svg" alt="SOC-MATE" height="64">
  </picture>
</p>

<p align="center">
  <strong>A zero-setup, browser-only snippet and template manager for SOC analysts.</strong><br>
  Find → fill → copy → paste. Nothing leaves your machine.
</p>

<p align="center">
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-407F82"></a>
  <img alt="Vue 3" src="https://img.shields.io/badge/Vue-3-407F82">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-6-407F82">
  <img alt="Works offline" src="https://img.shields.io/badge/works-offline-407F82">
  <img alt="No backend" src="https://img.shields.io/badge/backend-none-407F82">
</p>

---

## Introduction

You know the sentences. *"SHA256 … was checked on VirusTotal; 3 of 70 vendors flagged it as malicious."* *"The URL … was added to the proxy block list."* *"Closed as false positive, triggered by expected admin activity."* You write them ten times a shift, into the ticket, the case notes, the Teams chat and the handover mail. And every time, you dig the last version out of an old ticket, fix the hash, forget to defang the URL and paste a live link into a channel with 200 people in it.

**SOC-MATE** fixes exactly that. It's a small web app that keeps **your recurring sentences as templates** with placeholders. Search for one, fill in the blanks (the hash is already there, straight from your clipboard), press `Ctrl+Enter`, and paste clean, defanged plain text wherever it needs to go. It runs entirely in your browser. No server, no account, no install, no infrastructure ticket.

## Features

- **Find** - One search box over title, text and tags, and it forgives typos. `/` or `Ctrl+K` jumps to it from anywhere, arrow keys and `Enter` do the rest. Favourites are pinned on top, followed by what you used recently, and categories work as a simple filter.
- **Fill** - Every `{{placeholder}}` in a template becomes a form field, with a live preview of the final text right next to it. Placeholders can be `text`, `multiline`, `select` or `number`, required or optional, with a default value. `Tab` moves to the next field.
- **Automatic tokens** - `{{clipboard}}` drops in whatever you just copied (usually the IOC you were looking at), and `{{date}}` and `{{time}}` fill themselves in. Templates without placeholders copy immediately, no form in the way.
- **Copy** - `Ctrl/Cmd+Enter` copies plain text, with a clear confirmation. `Esc` clears the form and takes you back to search, and Undo is offered in case that was a mistake.
- **Defanging** - URLs, domains, IPs and email addresses are defanged on copy (`https://evil.com` becomes `hxxps://evil[.]com`). Turn it on or off globally, and override it per template: *Always* for the phishing write-up, *Never* for the internal host lookup.
- **Your own templates** - A form-based editor with live validation: duplicate keys, empty fields, placeholders used in the text but never defined (or the other way round). Placeholders are picked up from the text automatically. Duplicate a template as a starting point, and sort everything into your own categories.
- **Team templates from one URL** - Point SOC-MATE at a template file on your team's server and everyone gets the same set. It's cached for offline use and refreshed every 15 minutes. Need a slightly different wording? **Customise** a team template into your own copy. When the team changes the original later, SOC-MATE tells you and lets you **compare** the two, **keep yours** or **revert**.
- **Import, export and backups** - Export your templates as a normal template file (ready to share, or to host as a team URL), or as a full backup with settings, favourites and usage. Import always shows a preview first, and conflicts default to keeping your version.
- **Your date format, your time zone** - UTC or local time, a handful of presets or your own pattern, with or without the time-zone suffix.
- **Keyboard first** - Everything works without a mouse.
- **Split-screen friendly** - Designed for a half-screen pane, and usable down to side-panel width (about 360px).
- **Light and dark** - Both themes are first-class and follow your OS by default.

## Why It's Built This Way

### 1. Your Data Never Leaves The Browser

Templates, settings and usage are stored in your browser's IndexedDB. There is no backend, and the app makes **no external requests**: no CDN, no analytics, no web fonts and no icon APIs. Everything, the icons included, is bundled at build time.

The one and only exception is the **template URL**, and it's locked down hard: https only, no credentials, no referrer, a timeout and a size limit, and the response is only ever read through the template parser.

That makes SOC-MATE usable in places where cloud snippet tools, and browser extensions that want to "read and change all your data", are a hard no.

### 2. Pasted Content Is Treated As Hostile

What you paste into a SOC tool is attacker-controlled by definition: URLs, command lines, email subjects, file names. SOC-MATE renders all of it as plain text, never as HTML, and copies plain text out. With defanging on, a malicious URL leaves SOC-MATE unclickable.

### 3. Plain JSON, On Purpose

A template file is a readable JSON document with readable IDs (`vt-hash-verdict`, not `a7f3c9e1-…`), so teams can keep their set in Git, review changes in a pull request and host it anywhere that serves a static file. The schema is published as [JSON Schema](app/public/template-file.schema.json), so your editor autocompletes and validates it for you.

```json
{
  "id": "vt-hash-verdict",
  "title": "VirusTotal hash verdict",
  "category": "malware",
  "tags": ["virustotal", "hash"],
  "body": "SHA256 {{hash}} was checked on VirusTotal; {{detections}} of {{total}} vendors flagged it as {{verdict}}.",
  "placeholders": [
    { "key": "hash", "label": "SHA256", "required": true, "default": "{{clipboard}}" },
    { "key": "detections", "label": "Detections", "type": "number" },
    { "key": "total", "label": "Total vendors", "type": "number", "default": "70" },
    { "key": "verdict", "label": "Verdict", "type": "select", "options": ["malicious", "suspicious", "clean"] }
  ]
}
```

Template files never carry settings. A team decides *what* you can paste, never *how* your app behaves.

### 4. A Companion, Not A Platform

SOC-MATE doesn't try to be your SIEM, your SOAR or your ticketing system, and it doesn't generate text for you. No accounts, no sync, no integrations. It holds the sentences you already know how to write, and gets them into your clipboard fast.

## Getting Started

### What You'll Need

- [Node.js](https://nodejs.org/) 24 (the version CI uses)
- [Yarn](https://classic.yarnpkg.com/) 1.x
- A Chromium-based browser (Chrome, Edge, Brave)

Or just use the included **Dev Container** (VS Code, GitHub Codespaces), which sets everything up for you.

### Run It Locally

```bash
git clone https://github.com/schufeli/soc-mate.git
cd soc-mate/app
yarn install
yarn dev
```

Open [http://localhost:5173](http://localhost:5173). That's it. The example starter set loads on first start, so there's something to try right away.

### Build For Production

```bash
cd app
yarn build      # Vite build + type check, output in app/dist
yarn preview    # serve the production build locally
```

The output in `app/dist` is a fully static site. Drop it on any static host (S3 + CloudFront, Nginx, GitHub Pages, an internal file server) and you're done. Since routing happens in the browser, configure your host to fall back to `index.html` for unknown paths.

### Checks

```bash
yarn lint        # ESLint, including the coding style
yarn typecheck   # vue-tsc
yarn test        # Vitest unit tests
```

CI runs all three on every push and pull request.

### Using The Dev Container

Open the repository in VS Code and choose **Reopen in Container**. The container comes with Node, TypeScript and the Vue extension, and it forwards Vite's port `5173` straight to your browser.

## Keyboard Shortcuts

| Shortcut | Action |
| --- | --- |
| `/` | Search templates |
| `Ctrl/Cmd+K` | Search templates, also while typing in a field |
| `↑` / `↓` | Previous / next template in the list |
| `Enter` | Open the selected template |
| `Tab` | Next placeholder field |
| `Ctrl/Cmd+Enter` | Copy the filled text; save in the editor and dialogs |
| `Esc` | Clear the form and go back to search (Undo is offered); cancel in the editor |

The full list is also in the app under **About**.

## Tech Stack

- **[Vue 3](https://vuejs.org/)** with `<script setup>` and TypeScript, built with **[Vite](https://vite.dev/)**
- **[Nuxt UI](https://ui.nuxt.com/)** (Vue mode) and **[Tailwind CSS v4](https://tailwindcss.com/)**
- **[Pinia](https://pinia.vuejs.org/)** for state and **[Vue Router](https://router.vuejs.org/)** with nested routes
- **[Dexie](https://dexie.org/)** for IndexedDB
- **[zod](https://zod.dev/)** for the template schema and **[Fuse.js](https://www.fusejs.io/)** for typo-tolerant search
- **[Lucide](https://lucide.dev/)** icons, bundled locally
- **[Vitest](https://vitest.dev/)** and **[ESLint](https://eslint.org/)** to keep everyone honest

## Project Structure

```
.
├── .devcontainer/        Dev Container setup
├── .github/assets/       README logos
├── .github/workflows/    Checks, and the deploy pipeline (S3 + CloudFront)
└── app/
    ├── public/           Favicons, the example starter set and the template JSON Schema
    └── src/
        ├── core/         Pure logic, no Vue and no browser APIs: schema, parser, placeholders,
        │                 defanging, search, import/export, version compare (all unit tested)
        ├── components/   Template list, detail, editor, preview, import/export dialogs, ...
        ├── constants/    Keyboard shortcuts
        ├── layouts/      Sidebar + header layout
        ├── storage/      The IndexedDB adapter
        ├── stores/       Pinia stores (app, settings, usage, templates, fill, backup, source)
        └── views/        Library, Settings, About
```

`src/core/` stays free of anything Vue- or browser-specific on purpose: the browser extension will reuse it as is.

## Roadmap

Here's what's planned next:

- **Offline and installable** - a proper PWA, so SOC-MATE opens even when the network doesn't
- **Polish for v1.0** - a full keyboard and accessibility pass, both themes at every width, end-to-end tests and security headers
- **A real starter set** - templates written during actual shifts, replacing the clearly marked examples
- **Browser extension** - SOC-MATE in your browser's side panel, synced from the website, right next to the console you're working in

## Important: Where Your Data Lives

Your templates, settings and usage live in your browser's IndexedDB, scoped to the URL you open SOC-MATE on. That means:

- **Clearing your browser data deletes your templates.** SOC-MATE asks the browser for persistent storage and reminds you when you have changes you haven't exported in a while, but export regularly anyway.
- **Nothing syncs** between browsers, profiles or machines. That's by design. Use export and import, or a team URL.
- **Anyone with access to your browser profile can read them.** Treat the machine like you'd treat your case notes.

## Security

Found a vulnerability? Please **don't** open a public issue. Report it privately through GitHub's [private vulnerability reporting](https://github.com/schufeli/soc-mate/security/advisories/new) instead, and I'll get back to you as soon as I can.

## Contributing

Issues and pull requests are welcome. A few ground rules keep the project true to its purpose:

- **No external requests.** No CDNs, analytics, remote fonts or icon APIs. The template URL is the only exception.
- **No new dependencies** without discussing them in an issue first.
- **Times are stored in UTC** (ISO 8601) and never hard-coded to a locale, date format or time zone.
- **User content is rendered as text**, never through `v-html`.
- **`src/core/` stays pure.** No Vue and no browser APIs; ESLint enforces it.

For anything bigger than a small fix, please open an issue first so we can talk about the approach.

## License

[MIT](LICENSE) © 2026 Simon Schaufelberger

## Summary

SOC-MATE is the clipboard I wanted during every shift: the sentences I write over and over, one search away, filled in, defanged and ready to paste. It runs locally and offline, it doesn't trust anything you paste into it, and it stays out of your way.

Happy hunting! 🔍
