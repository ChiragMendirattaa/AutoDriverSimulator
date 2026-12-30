# Delhi Auto verification

## Production build on an RTX 4050 Laptop GPU

TypeScript and Vite passed. Vite reported a large bundle warning. Headless Chrome used D3D11 and the high-performance GPU. The table measures browser animation frame intervals after warm-up with Ultra selected. The 1080p sample followed the driving run with the throttle released.

| Scene | Viewport | Average FPS | 95th percentile frame time | Frames over 33.33 ms | Observed internal width |
| --- | --- | ---: | ---: | ---: | --- |
| Rainy night cockpit, stationary, 12 s | 1280×800 | 92.6 | 14.6 ms | 0 of 1112 | 1203–1280 |
| Rainy night drive, 5.5 s, peak 50 km/h | 1280×800 | 79.0 | 14.8 ms | 2 of 435 | 1280 |
| Rainy night cockpit, 10 s | 1920×1080 | 91.2 | 19.8 ms | 0 of 913 | 1804–1920 |

60 FPS allows 16.67 ms per frame. Some frames exceeded this budget. These short samples do not establish a sustained minimum in every district or on other devices. Ultra adjusts internal resolution and view distance, spreads reflection and shadow updates over time, and uses screen-space windshield refraction. The HUD stays at display resolution.

## Gameplay checks in isolated Chrome sessions

- Recovery at 11 stops retained full health. Three recoveries during a fare retained the destination and rating. Repeated emergency recovery charged once. Marine Drive recovery returned to the road.
- Checked opposite signal phases and inspected the rendered signals. All 110 ordered stop pairs had finite routes. Off-road map clicks snapped to the graph.
- VIP upgrade updated the pending quote from ₹64 to ₹69 and preserved an accepted rate. Skipped offers stayed hidden until leaving pickup range. An automated India Gate to Connaught Place trip completed with one ride and ₹59 paid.
- Checked garage feedback, vehicle switch duplication and blocking during a fare, long minimap labels, and the 640×360 layout. The fare card and minimap had 51 pixels of clearance.
- Refueling at 9 m/s was rejected. Parked refill cost ₹130. A milder hit after severe front damage left light output at 18%.
- Traffic and pedestrian clipping can still occur. The tests cover selected cases, not every intersection or animation.

## Repeat locally

Install Chrome and run npm ci in this directory. For test scripts only, run npm install --no-save --package-lock=false playwright-core@1.66.1. With the development server on port 5173, run these commands individually. The scripts use temporary profiles and write images to test-results. The ride script uses simulated controls. Inspect the logged payout and screenshots for visual checks.

    node tests/regression.cjs
    node tests/fixed-ui.cjs
    node tests/fixed-ride.cjs

For performance, run npm run build and start the preview with npm run preview -- --host 127.0.0.1 --port 4178. Close other GPU-intensive programs and run the following command in another terminal.

    node tests/final-perf.cjs http://127.0.0.1:4178
