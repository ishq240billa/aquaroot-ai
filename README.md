# AquaRoot AI

English-first micro-irrigation decision-support prototype. Combines manually entered or simulated volumetric soil moisture, crop stage, root depth, weather forecasts and a daily water budget. The valve is virtual; no physical device is connected.

## Run or publish

No installation or build required for GitHub Pages. Upload index.html, style.css, app.mjs, model.mjs, test.mjs and this README to the repository root (retain existing LICENSE). In Settings > Pages choose Deploy from a branch, main, / (root), then Save. The site URL is shown once deployment succeeds. For local use, run `python -m http.server 8000` inside the folder, then open http://localhost:8000. Run model assertions with `node test.mjs`.

## Demo

1. Open the default sample field and compare both strategies. Weather is explicitly synthetic until you select a real town and successfully load a forecast.
2. Set forecast rain to fail. Recalculate, compare stress and water use, then simulate a valve cycle. Emergency stop cancels the simulation. Download the schedule CSV.
3. Try a different crop or manual calibrated volumetric moisture reading. Optionally enter at least three dry-day ET0 and VWC-drop pairs to fit the demand multiplier.
4. Run the local benchmark. Report both water and below-threshold days, including unfavorable outcomes.

## Model and limitations

FAO-56 inspired daily bucket approximation: crop ET = reference ET0 * approximate stage Kc * multiplier. The multiplier is a bounded one-parameter least-squares fit to user observations (not a pretrained AI model). The soil texture defaults, root depth, 45% allowable depletion and 80% effective rainfall are illustrative assumptions, not field-calibrated. Water storage is capped at field capacity; end-of-day below-threshold status is a stress proxy. Both strategies are evaluated against the same simulated actual weather and demand. Fixed-threshold strategy refills when below threshold; adaptive strategy forecasts demand and rainfall to target a smaller reserve. Both respect the daily gross-water budget. The model does not handle hourly rainfall, hydraulic constraints, salinity, crop yield, sensor errors or real actuator safety. The initial forecast day uses full-day totals even if the day has begun. No autonomous physical watering is enabled. Actual hardware integration needs calibrated sensors, independent safety cutoff, timeout, flow feedback and professional field validation.

## Flagsmith (requires account configuration; not yet live verified)

1. Create a Flagsmith project/environment. In Environment Settings > Warehouse enable the managed warehouse and send a first test event; wait until Connected.
2. Create an enabled multivariate flag `irrigation_strategy`, with variations whose values are exactly `baseline` and `adaptive`, and keyed variants. Configure an experiment with 50/50 allocation and a conversion metric for `irrigation_plan_success`. Start the experiment in a test environment.
3. In the website's Experiment lab expand the optional Flagsmith connection, enter the **client** environment ID (never a server/admin key), and run one enrolled synthetic test. The SDK loads from esm.sh, pinned to @flagsmith/flagsmith 12.4.0. It creates a fresh anonymous synthetic identity per click, requests the experiment flag, runs only the assigned strategy for one randomly selected synthetic case, and tracks success if zero below-threshold days and gross water <=35,000 L over seven days. Verify exposure and conversion in the Flagsmith warehouse; a flush is not proof of ingestion. Repeat with multiple synthetic identities if the event pipeline is confirmed. Do not mix synthetic and real outcomes.
4. The local side-by-side benchmark does not send telemetry or count as a Flagsmith experiment. Live integration needs verification against your environment; no results have been claimed. The browser SDK's experimentation interface is beta and may change.

## Sources

- FAO-56: https://www.fao.org/4/x0490e/x0490e00.htm
- Open-Meteo: https://open-meteo.com/en/docs (live API calls are subject to network availability and rate limits; unavailable readings are not invented).
- Flagsmith: https://docs.flagsmith.com/experimentation/connect-a-warehouse and https://docs.flagsmith.com/experimentation/set-up-with-a-coding-agent

AI assistance was used to create this starter prototype. Review the implementation, validate model assumptions and document your own contributions before submitting to the hackathon.
