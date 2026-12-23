# 001 The app is a static page, with no server

Status: accepted
Date: 2026-12-23

## Context
The chart maker inside the drum game (Godot) is hard to use and can't be sent to anyone. The editor should be a link the osu!taiko people can open.

## Choice
A page of plain files: `dist/` on any static host. Songs are opened from the user's disk and never leave it. TypeScript, no framework, esbuild for the two bundles (TS-1). `tools/serve.ts` is only for working on it.

## Why
Nothing to run, pay for or keep safe, and no uploads of other people's music. The game's maker stays as it is.
