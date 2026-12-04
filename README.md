# Living World Simulation (TDCP) v3.3

A JavaScript system for AI Dungeon that provides a persistent in-world calendar and time system, character cycle and pregnancy tracking, paternity records, and related Story Card controls.

## Package contents

- `Library.js` — shared system library. Add this to the AI Dungeon Shared Library as `LWS`.
- `Input.js` — AI Dungeon Input script.
- `Context.js` — AI Dungeon Context script.
- `Output.js` — AI Dungeon Output script.

The three script hooks call the shared `LWS` library. Install the Library before enabling the hooks.

## Installation

1. Open your AI Dungeon scenario's **Scripting** page.
2. Open **Shared Library** and create or replace the `LWS` library with the complete contents of `Library.js`.
3. Open the **Input** script and paste the complete contents of `Input.js`.
4. Open the **Context** script and paste the complete contents of `Context.js`.
5. Open the **Output** script and paste the complete contents of `Output.js`.
6. Save the scripts.
7. Test in a private scenario before using the system in an established adventure.
8. Open the generated **Player Profile** Story Card and enter the player's name and sex. Automatic NPC registration depends on this setup.

## Important notes

- Keep the four files together. The Input, Context, and Output hooks depend on the shared Library.
- The Library source is preserved as supplied. Its internal header identifies it as `v3.2`; this repository package is designated `v3.3`. The source header has not been silently edited.
- This repository does not include scenario-specific Therian or Goblin Civilization extensions.
- This package has not been represented as exhaustively regression-tested. Test it in a private scenario and report reproducible issues with the AI Dungeon client/version and steps to reproduce.

## Compatibility

Designed for AI Dungeon's scripting environment. Exact behavior may depend on the scripting features available in the user's AI Dungeon client.

## License

No license has been selected. All rights are reserved by default. Contact the repository owner for permission before redistribution or reuse beyond what applicable law allows.
