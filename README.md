# City Rider

A browser motorcycle career game set on a fictional coastal map inspired by the supplied reference. The eastern city, mountain pass, lagoon, farms, western port, island and Ocean Link are connected by roughly 21 km of roads. The map and route planner use the same road data as the 3D world.

## Play

Use a current WebGL 2 browser. Click **Start Game** and press **P** to open the smartphone. Choose **Rider** or **Food**, then accept the request. Ride along the lime route, stop within 12 metres of the marker, and press **F** to pick up. Repeat at the destination to collect the fare. Late orders still pay the base and distance fare. Jobs are optional. With no active job, tap the map to navigate to the nearest named stop.

| Key | Action |
| --- | --- |
| W / Up | Throttle |
| S / Down | Front brake |
| Space | Rear brake |
| A and D / Left and Right | Steer and lean |
| B | Push backward at low speed |
| C / mouse wheel | Cycle cameras / adjust chase distance |
| Q / E | Left / right indicator |
| L / R | Headlight / recover |
| P / M / F | Phone / map / interact |
| Escape | Pause, resume or return |

Touch controls support simultaneous throttle and steering. Landscape is recommended. Continue restores the career stored in this browser on this device. Private browsing, clearing site data or switching between the hosted and standalone versions can affect access to saved progress.

## Development

Use Node.js 22.12 or later. Run `npm ci`, `npm run dev`, `npm test` and `npm run build` from this folder. The static website is built in `dist`.

- TerrainSystem and NavigationSystem generate a height field, shared road graph and shortest paths. WorldEnvironment batches roadside scenery into visible chunks and switches terrain detail with camera distance.
- MotorcyclePhysics integrates at 120 Hz with longitudinal power, an automatic gearbox, a low-speed clutch approximation, mass, load transfer, limited friction, grade and lean. MotorcycleController renders the procedural bike, suspension, rider, passenger, instruments and cameras.
- Career handles jobs, fares, safety, expenses, unlocks and local saves. Edit the fares object in src/Career.ts to rebalance the economy.
- Game coordinates rendering, inputs, traffic, weather, audio and career state. The interface and phone are in src/main.tsx and the map is in src/Map.tsx.

## Scope

The handling is a custom simplified simulation. Collisions use approximate shapes and falls use animation. NPCs follow sampled routes and scripted behaviours. The five original bikes share procedural parts and use approximate specifications. Free roaming is open from the start, with longer job routes and premium fares gated by progression. The game uses synthesized Web Audio, environment-map reflections, shadows and original generated menu art. No mobile app package or online account is needed. Performance depends on the browser and GPU.

