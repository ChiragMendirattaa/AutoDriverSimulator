# Delhi Auto · Driver Simulator

A keyboard and mouse driving game for desktop WebGL2 browsers. The map is a compressed, fictional interpretation of Delhi, about one kilometre across. Models, signs, most textures and sound effects are generated locally. India Gate, the canopy and the bumper use material samples from the bundled remaster image in public/delhi-morning.png. The game includes three generated Hindi voices in public/speech.

## Start

Use Node 22.12 or newer. In this folder run `npm install` and `npm run dev`. Open the URL Vite prints. For a production build run `npm run build` followed by `npm run preview`. Serve the game over HTTP. Opening index.html directly from disk will not load the modules.

## Marine Drive

Drive to the southern edge of the map, or press **B** when parked between fares to visit the promenade at sunset. The same shortcut is available on the full map. It clears the current waypoint, resets the weather to dry and sets the time to 17:33. Press **E** to accept a waterfront pickup, **R** for rain or **T** to see the evening lighting.

Marine Drive is a fictional extension inspired by Mumbai's waterfront. It shares the road network and economy with Delhi.

## First trip

Press **E** to pick up the waiting passenger at India Gate. Drive toward the arch and follow the mint line left around the island. At the next junction turn right for Connaught Place. Brake within 13 metres of the passenger marker. The base fare is ₹30 plus ₹32 per kilometre and ₹0.08 per second, modified by the meter upgrade. A clean trip earns up to ₹10 extra. The rush bonus expires after 30 seconds plus 150 seconds per planned kilometre.

| Key | Action |
| --- | --- |
| W / S, up / down | Accelerate or brake into reverse |
| A / D, left / right | Steer |
| Space | Handbrake |
| E / X | Accept or skip a nearby fare |
| C | Cycle chase, cockpit and orbit views |
| Drag / scroll | Orbit and zoom in orbit view |
| H | Horn |
| M | Map and waypoint selection. Green G markers are IGL stations |
| F | Park and refill at a station for ₹65 per unit |
| G | Open the garage while parked |
| Q | Graphics settings and controls |
| B | Marine Drive sunset visit |
| N | Visit the Chandni Chowk night market while parked between fares |
| P | While parked near India Gate, cycle between the vendor, traffic officer and driving view |
| L | Toggle Hindi speech. Devanagari captions remain visible |
| J | Cycle wipers through Auto, Intermittent, Fast and Off |
| T / R | Advance four hours or toggle monsoon rain |
| V | Recover near the closest stop. Emergency fuel or repairs cost up to ₹100 |
| Escape | Return to driving |

Garage upgrades, customization, vehicle ownership, rating, cash, fuel, condition, completed rides and quality are saved in localStorage for the current browser origin. A reload starts at India Gate without an active fare.

While a fare is active, its meter rate is locked and vehicle changes wait until drop-off. Skipping an offer suppresses it until you leave the pickup radius. Map clicks away from icons snap to roads. Recovery looks for a clear nearby lane before spending emergency funds.

## Rendering and simulation

- Accept a fare with E to hear a destination request and reply. Passengers comment on rain, traffic, collisions and arrival. One driver recording set covers every fare. The two passenger recording sets alternate by character. The audio files are bundled with the game. If a file fails to decode, the browser can fall back to system speech synthesis. Captions continue when speech is muted or unavailable.
- In Chandni Chowk, near the Red Fort and in Karol Bagh, stop at red pedestrian signals. Crowds cross in both directions and traffic waits longer during rush hours and rain. Reaction delays make the queue start moving gradually. The minimap reports nearby slow traffic. AI can still get stuck at busy intersections.
- Officers at three market crossings follow the signal cycle, wave traffic through and raise a lit baton during pedestrian stops. A fourth officer marks the slow approach to India Gate. The nearest chai and fruit stalls have animated vendors. Use P between fares at the starting location for close-ups.
- Medium and Ultra use daytime sun cascades. Nearby pedestrians cast projected shadows based on the sun direction and headlight cone. Ultra adds a 512-pixel headlamp shadow map for nearby geometry. Splash droplets follow ballistic trajectories at the wheels when they pass through puddles.
- Monsoon mode includes gusts, cloud illumination, tyre spray, distant thunder and occasional lightning. Asphalt combines generated aggregate maps with patched surfaces, cracks, wheel tracks and dust.
- Press N from the starting position to visit the night market, then C and R for the rainy cockpit. The wiper sweeps automatically in rain. A 256-sector history on the glass tracks the last crossing of the blade. Off finishes the current sweep before parking. Intermittent and Fast can also run in dry weather.
- Nearby passengers and the driver use facial blend shapes for blinks, gaze, smile and jaw motion. The audio clock, measured speech energy and Hindi spelling control lip closure, rounding, stretching and jaw movement. Timing within syllables is estimated. The seated passenger leans under acceleration, braking and turning. Skin, cotton and denim use generated colour, normal and roughness textures. Market pedestrians use instanced parts, static facial features up close and simpler silhouettes farther away.
- Four nearby point lights illuminate the street and shops. Mesh-based light pools, vehicle beams and halos approximate additional light sources. The market is a fictionalized layout.
- Low uses reduced resolution and FXAA. Medium adds two blended sunlight shadow cascades and headlight shadows, with a depth-dependent 4×4 weighted filter, HDR bloom, dust particles, depth-aware camera motion blur (cycle Off, Normal and Strong in Q settings), volumetric sunlight through cascaded shadow maps, paired headlight beams and scattering around the four closest light sources. Medium uses 10 ray samples and Ultra uses 20 with additional headlight shadow testing. Low uses transparent beam meshes. Medium and Ultra add screen-space ambient occlusion with 8 and 16 depth samples respectively. Toggle it in Settings (Q). Low retains material occlusion only. Ultra uses screen-space windshield refraction, scene luminance sampling and depth blur. The simpler presets adapt exposure to ambient lighting.
- Periodic noise generates the albedo, normal, roughness and cavity occlusion maps. The sky uses the bundled 2K [Kloofendal 48d Partly Cloudy Pure Sky](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky) panorama from Poly Haven (CC0), with atmospheric scattering, animated storm clouds and a procedural fallback. A half-float HDR cubemap updates with time and weather for environment lighting. Press K to cycle Neutral, Cinematic, Golden and Cool, or choose a color grade in Q settings. Cinematic is the default and responds to daylight and rain. Grades apply before ACES and leave the HUD unchanged. The selected grade is saved locally. Ground haze varies with camera height. Puddles use the sky environment and animated ripples. Medium and Ultra also render a mirrored street view for wet asphalt, with noise-driven distortion and roughness. Rain increases light scattering near vehicle and street lights.
- Cannon-es steps at 90 Hz with a three-wheel raycast controller. Traffic occupies two lanes per direction on main roads and merges near junctions. Instanced walkers follow sidewalk routes. Pedestrians are scenery and have no collision bodies. GPS uses shortest paths on that graph. Market shortcuts and the raised Ring Road deck are available for manual driving.
- Press C once from chase view to see the analog speedometer, digital fare display, controls, seat trim and live side mirrors. Both mirrors share one rear-facing camera. The driver grips the steering bar and the wiper clears procedurally generated beads of water in cockpit view. The dashboard switches and key are cosmetic.
- After the first keystroke or click, a Web Audio processor models individual firing pulses, exhaust delay, engine resonance, four simulated gear ratios, and tire hiss. Classic, CNG and electric models use different pulse rates or motor harmonics. Run on localhost or HTTPS for AudioWorklet support. A simpler fallback runs if the processor cannot load.
- Medium and Ultra target 60 FPS with adaptive resolution. Ultra uses up to 3.04 megapixels, reduces internal resolution to as little as 64% per axis under load and adjusts view distance between 170 and 245 metres. The HUD remains full resolution. Shadow, mirror and wet-road updates are staggered. Use Low on slower devices.
- The procedural models are stylized. Traffic can queue or clip at turns, and some decorative surfaces lack collision. Stop within 21 metres and press E. The camera follows the passenger stepping in, then returns to the chosen driving view. The meter starts when seated and payment follows the exit animation. Pedestrians and passengers can clip through scenery or vehicle parts. Traffic plans turns, adjusts speed to gaps, and yields to passengers in its lane. Collisions can dent panels, crack glass, weaken lights, pull steering and reduce power. Damage is saved until you park and use Repair in the garage. The collision hull stays rigid. Electric mode uses a shared energy and refill system. This is a driving game with approximate physics and fares. Performance depends on the browser, resolution and GPU.


- Street particles share a 512-slot pool. Rear tires kick up dust during dry driving, turns and braking. Exhaust varies by engine and is disabled on electric autos. Hard collisions emit short sparks. Leaves drift from nearby trees. Graphics quality scales the emission rates.
