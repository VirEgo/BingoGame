# Legacy Pages compatibility artifacts

The Pages workflow publishes these redirects only when the repository variable FAMILY_GAMES_ORIGIN is nonempty. If the variable is blank, the original client build is used unchanged. Keep old backend services for rollback until separately authorized to stop them.

After successful public HTTPS and full-game verification of the **actual** new host, set the public deployment variable `FAMILY_GAMES_ORIGIN` to that exact HTTPS origin (without a path, credentials, query, or fragment), and build one artifact per legacy repository:

```powershell
$env:FAMILY_GAMES_ORIGIN = '<verified HTTPS origin>'
node scripts/legacy-pages/build-legacy-pages.mjs bingo out/bingo
node scripts/legacy-pages/build-legacy-pages.mjs battleship out/battleship
node --test scripts/legacy-pages/legacy-routing.test.mjs
```

Upload ONLY the matching folder (containing index.html and 404.html) as the old repository's Pages artifact. Retain the original application source and old deployments until confirmed cutover.

- Old Bingo root -> /bingo/; hash invite #/room/ABCDE -> /bingo/room/ABCDE; direct legacy /BingoGame/room/ABCDE via 404 fallback also maps.
- Old Battleship root -> /battleship/; ?room=ABC123 or /battleship/game/ABC123 -> /battleship/?room=ABC123.
- Malformed, duplicate, or conflicting room inputs fall back to the corresponding game root rather than arbitrary navigation.
- Only shareable room codes are preserved. No other query/hash, local/session storage, cookie, identity, or resume token is read or forwarded. The referrer policy is no-referrer. Destination is a canonical, build-time fixed HTTPS origin.
- Browser navigation replaces the old history entry. The visible link provides a fallback; without JavaScript it opens the game root and explains manual entry.
- Old in-memory rooms do not migrate: allow old active games to finish before cutover. A valid old code may still refer to a room that no longer exists.

The included tests use `https://familygames.example` as a non-production test origin. They do not contact any network service. For rollback, remove FAMILY_GAMES_ORIGIN from the repository Actions variables and rerun the Pages workflow; the original VITE_SERVER_URL must remain configured.
