# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Anyone who opens the link, mostly on a computer with a mouse, for a few minutes of play. They have no prior knowledge of the project and should be playing within seconds.

## Product Purpose
Pet Cursor puts a small animal behind the visitor's mouse pointer. It chases the pointer, reacts to clicks, scrolls and shakes, and lives in its own world with a small quest. Success: a stranger understands it at once, picks an animal and plays.

## Positioning
The pointer itself is the toy: eight animals, each with its own movement, its own hand-drawn world in its own painting style, and its own story, with nothing to install.

## Operating Context
A static site, opened in a browser. The main page is for choosing; each animal opens its own Play view (`pixi/index.html?pet=<key>`).

## Capabilities and Constraints
- Eight animals: Shiba, koi, sheep, swallow, octopus, penguin, fennec, gibbon. All listed in `pets.js`, which must stay the one place to add an animal.
- Every animal answers to: move, click, right-click, hold, double-click, scroll, gentle shake, hard shake, loading, rest.
- Quests keep their progress in the browser. No accounts, no server, no build step; pages must also open straight from disk.
- Works by touch, but was made for a mouse. Needs WebGL; without it an older canvas version of three animals is the fallback.
- The older canvas version (`plain.html`) and the three.js one (`three/`) stay in the repository; no page links to them (for now).

## Brand Commitments
- Name: Pet Cursor. Page copy in English, like the game.
- The animals are drawn as stickers with a white edge; their icons are the `<key>.svg` files.

## Evidence on Hand
The eight playable scenes themselves, and pictures taken of them. There are no users, testimonials, press or numbers to quote; none may be made up.

## Product Principles
- Show the animal chasing the visitor's own pointer before explaining it.
- Each world keeps its own style; the main page frames them and does not repaint them.
- One click from the main page to playing.

## Accessibility & Inclusion
Keyboard and touch must reach every animal. Reduced motion is honoured throughout the project.
