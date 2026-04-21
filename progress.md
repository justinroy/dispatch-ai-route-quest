Original prompt: I want to plan a UPS visual role playing game for kids  I want them to learn how UPS uses ORION to navigate shorter distences

## Progress

- Created the first playable browser prototype plan and implementation files.
- Goal: teach children that changing the order of delivery stops can reduce distance, fuel use, and time.
- Initial Playwright screenshot passed visual inspection.
- Found a canvas input scaling issue during full-route testing because CSS width exceeded the canvas coordinate width.
- Updated the canvas wrapper to max at 960px so pointer coordinates match the internal canvas on desktop.
- Full-route Playwright test completed after the scaling fix: six stops selected, ORION helper displayed, drive animation completed, and final message showed miles saved.
- Polished the ORION helper panel so the ORION mileage is hidden until the child asks for help or completes a drive.
- Final screenshot check passed after the panel polish.
- `node --check game.js` passed.
- Updated routing so the gold path, ORION path, route mileage, and truck animation all use shortest paths over the visible road graph instead of straight-line stop-to-stop movement.
- Verified a full route completion and a mid-drive screenshot; the truck now stays on roads while driving.
- Changed the return-to-hub behavior so the player must explicitly click the Parcel Center as the final stop before Drive starts.
- Verified Drive is blocked after six deliveries until the hub is selected, then verified a full route completion with "Parcel Center" as stop 7.
- Added traffic and road closure events with buttons for Traffic, Closure, and Clear.
- Road closures are guarded by a reachability check so every stop remains reachable from the Parcel Center before a closure is applied.
- Traffic slows road weighting for route calculations, and closures are avoided by the shortest-path logic.
- Verified an ORION event route and a full player drive with active traffic plus a closure.
- Tightened the top HUD so it no longer overlaps the hub or library area.
- Replaced the visible ORION wording with Dispatch AI Helper language in the title, helper label, button text, legend, and route messages.

## TODO

- Consider adding more missions after the first route-planning loop is stable.
