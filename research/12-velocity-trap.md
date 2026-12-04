# The velocity trap

> **Guest contribution.** Written by Jeff Ranew and edited lightly for web readability. Unlike our local Sumter County research pages, this piece looks at national industry trends rather than the Americus site specifically, and we have not independently checked its industry figures. Local Sumter County sources stay on our [sources and references page](08-source-desk.md).

## Why rushed hyperscale AI buildouts strain local communities

Traditional enterprise data centers grew gradually alongside local electric utilities and water systems. What is causing friction in rural and suburban towns today is the speed of the AI infrastructure boom: companies racing to bring massive campuses online in compressed timelines are pushing gigawatt-scale power and water demands onto local utilities built for much slower growth. When project schedules outrun equipment supply chains, local water supplies and the power grid often take the hit.

## General-purpose data centers vs. hyperscale AI campuses

Traditional enterprise data centers (used for web hosting, cloud storage, corporate software, and streaming) have workloads that rise during the day and dip at night. A typical enterprise server rack draws about 5 to 15 kilowatts (kW), and its heat can usually be handled with standard air cooling and ordinary substation connections.

Hyperscale AI campuses built for training and running large models look very different:

| Metric / dimension | General-purpose data centers | Hyperscale AI facilities | Infrastructure impact |
|---|---|---|---|
| Primary workload | Web hosting, enterprise SaaS, cloud storage | LLM pre-training, deep learning, inference clusters | Shift to non-stop 100% continuous power draw |
| Per-rack power density | 5 kW to 15 kW | 50 kW to 120+ kW | Requires direct-to-chip liquid cooling and custom substations |
| Processor thermal draw | 150 W to 350 W per CPU | 700 W to 1,200 W+ per GPU/accelerator | Exceeds what standard air cooling can handle |
| Campus scale | 10 MW to 50 MW | 200 MW to 1,000+ MW (1+ GW) | Roughly equal to 150,000 to 750,000+ homes |
| Workload profile | Daily peaks and nighttime dips | Continuous 100% flatline load | Leaves utilities with less slack for load balancing |

## Supply chain backlogs push developers toward older stopgaps

Because AI construction has ramped up faster than factories can build electrical and cooling hardware, wait times for sustainable equipment have stretched dramatically:

- **Large power transformers (LPTs):** Delivery times have grown from around 12 months to 3 to 5 years (36–60 months).
- **Industrial closed-loop chillers:** Lead times for water-saving closed-loop cooling equipment now run 48 to 60+ weeks.

Rather than delaying opening dates while waiting for closed-loop hardware or transmission upgrades, many developers fall back on older, higher-impact workarounds.

### Evaporative cooling and water use

Modern closed-loop glycol and direct-to-chip liquid cooling systems recirculate coolant continuously, keeping ongoing water use very low (a Water-Use Effectiveness, or WUE, below 0.05 L/kWh). When closed-loop chillers are backordered, developers under deadline pressure often switch to open-loop evaporative cooling towers instead.

Evaporative towers cool by evaporating water straight into the air, using roughly 3 to 5 million gallons of potable water per day for a 200 MW facility. In dry or groundwater-dependent regions, that kind of daily draw puts a facility in direct competition with local drinking water wells and municipal utilities.

### Transmission queues and on-site fossil generation

Grid connections also take time: securing utility interconnection in major U.S. grids like PJM and MISO now takes 5 to 7 years. To skip the queue, some developers install behind-the-meter power on site by bringing in aeroderivative gas turbines, banks of heavy diesel generators, or pushing regulators to delay retiring older coal and gas plants.

The local fallout (higher air emissions, groundwater drawdown, constant low-frequency noise, and pressure on electric rates) comes directly from rushing construction past what local infrastructure can support.

| Infrastructure component | Standard lead time | Current backlog timeline | Stopgap solution adopted | Local impact |
|---|---|---|---|---|
| Large power transformers | 12 months | 36–60 months (3–5 years) | On-site gas turbines / coal plant extensions | Higher NOx and CO2 emissions, upward pressure on rates |
| Closed-loop chillers | 12–16 weeks | 48–60+ weeks | Open-loop evaporative cooling towers | 3M–5M gallons/day of potable water evaporated |
| Grid interconnections | 12–24 months | 60–84 months (5–7 years) | Unregulated behind-the-meter generation | Noise, air quality impacts, less utility oversight |

## Looking at the "AI race" argument

Supporters of fast-tracking data centers often argue that towns have to approve projects quickly so the United States does not fall behind China. Yet the global infrastructure numbers show the U.S. already holds a huge lead:

| Metric / dimension | United States | China | Global share |
|---|---|---|---|
| Total data center count | 5,427 facilities | 449 facilities | U.S. holds 45% of world total (~12,000 facilities) |
| Dedicated hyperscale facilities | 642 facilities (54%) | 190 facilities (16%) | U.S. has more than 3.3x China's hyperscale count |
| Installed IT power capacity | 53.7 GW (44%) | 19.6 GW (16%) | Global total: 122.2 GW |
| Siting approach | Rapid suburban expansion onto constrained grids | Paired with western renewable hubs and efficiency | China focuses on grid alignment and compute efficiency |

China's national "East-to-West Computing" strategy also prioritizes algorithmic efficiency and placing large compute clusters next to dedicated renewable energy sources in its western provinces, rather than dropping gigawatt campuses onto small suburban grids.

Asking local communities to trade away clean air, water security, and stable power bills in the name of speed is unnecessary given the U.S. lead in existing capacity.

## What communities can require instead

Communities can welcome digital infrastructure while protecting local utilities and neighbors by putting clear rules in place upfront:

1. **Require water-saving closed-loop cooling:** Prohibit open-loop evaporative cooling for high-density facilities (above 20 kW/rack), even if waiting for closed-loop chillers pushes back a developer's schedule.
2. **Tie growth to real grid capacity:** Avoid letting behind-the-meter fossil generation bypass utility oversight; require phasing to match confirmed transmission, storage, and clean generation capacity.
3. **Encourage better siting:** Direct massive campuses toward industrial sites with spare grid capacity or excess renewable energy rather than residential neighborhoods and tight water systems.
4. **Require public metrics before approval:** Mandate binding disclosures of Water-Use Effectiveness (WUE), Carbon Usage Effectiveness (CUE), and local grid stress studies prior to rezoning or permitting.

Done at a pace local grids and water systems can actually support, data centers do not have to conflict with neighborhood health or utility reliability.

## How this connects locally

The safeguards recommended above line up directly with our [pre-vote checklist](06-decision-checklist.md): put cooling specs in writing ([water](02-water.md)), cap generator hours by permit ([air](04-air-and-generators.md)), and settle grid load and upgrade costs before any vote ([grid](05-electricity-and-resilience.md)).
