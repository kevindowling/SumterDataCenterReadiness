# How large could its grid impact be?

## Summary

A single hyperscale data center can use as much electricity as an entire county, or far more. Keeping the local grid reliable comes down to having enough generation and transmission lines, making sure the developer pays for grid upgrades, and requiring the facility to stay online through normal voltage dips instead of tripping off all at once.

## County comparison, with a source warning

A [commercial data aggregator](https://findenergy.com/ga/sumter-county-electricity/) estimates Sumter County consumption at approximately **406,990 MWh per year**, equal to an average continuous load of **46.5 MW**. The source warns that its data may be incomplete or inconsistent; Georgia Power and Sumter EMC should certify a current figure.

| Constant facility load | Annual electricity | Multiple of third-party county estimate |
|---:|---:|---:|
| 50 MW | 438,000 MWh | 1.08× |
| 100 MW | 876,000 MWh | 2.15× |
| 150 MW | 1,314,000 MWh | 3.23× |
| 300 MW | 2,628,000 MWh | 6.46× |

These are arithmetic comparisons. The planned **400 MW IT load** is about **8.6 times** the third-party estimate of Sumter County's average load. Cooling, pumps, lighting and conversion losses would place total facility demand above 400 MW.

At the August 4, 2026 community meeting, a Georgia Power representative said the utility had met with the developer and could serve the load ([recording and summary](/meetings/2026-08-04-data-centers-are-coming/)). No will-serve letter accompanied the statement, which gave no service date or allocation of upgrade cost. Other planning material identifies 400 MW as the project's IT load.

## Documented grid events

[NERC has documented](https://www.ferc.gov/sites/default/files/2025-04/Presentation%20NERC%20Seeks%20to%20Address%20Reliability%20Impacts%20from%C2%A0Large%20Load%20Integration_1.pdf) sudden drops of roughly **1,500 MW** and **1,800 MW** of data center load in Northern Virginia after routine grid voltage dips. Even though transmission faults started the events, many data centers disconnected at the same moment, abruptly leaving power plants generating far more electricity than the grid was using.

Heavy round-the-clock power use raises planning and cost questions, while synchronized shutoffs create a separate stability risk for the grid.

## Georgia context

The [Georgia Public Service Commission reports](https://psc.ga.gov/site/downloads/datacenterfactsheet.pdf) that Georgia Power's projected seven-year need rose from 400 MW in 2022 to 6,600 MW in 2023 and later 8,500 MW as data-center proposals increased. In December 2025, the PSC approved 9,985 MW of new generation, approximately 80% expected to serve data centers. Statewide customer protections do not establish capacity at the Sumter County substation or transmission path.

## Residential solar and batteries

A voluntary household program could improve outage resilience and reduce some peak demand. It cannot cancel a large round-the-clock data-center load.

Important limits:

- Ordinary grid-tied solar shuts down during an outage unless islanding equipment is installed.
- Batteries shift energy; they do not create energy during a long cloudy period.
- Annual solar production equal to annual household use does not mean the home is physically off-grid.
- [Georgia Power's cited residential tariff](https://www.georgiapower.com/residential/solutions/solar/rooftop-installations/faqs.html) limits systems to 10 kW AC and pays exports below retail rates.
- Large distributed fleets require safe utility interconnection and voltage planning.

## What a community energy resilience program could look like

Rather than asking for a flat cash handout, residents could push for a developer-funded energy resilience package: home weatherization and efficiency upgrades first, rooftop solar paired with roughly one day of critical-load battery backup (estimated around **$40,000–$55,000 per home**, based on the [NREL 8 kW / 12.5 kWh benchmark](https://www.nrel.gov/docs/fy23osti/87303.pdf)), shared community solar for renters and shaded roofs, neighborhood cooling/charging hubs, and emergency-services funding.

Funding can scale with project size: for example, a **$500,000–$1,000,000 per approved MW** base fund paid in phase by phase, an annual per-MWh operating contribution, and extra penalties if generators exceed emergency hours or cause power-quality issues. On a 100 MW phase, that works out to a **$50–100 million** base fund plus annual payments.

That kind of program would also bring steady local work in energy audits, weatherization, electrical wiring, roofing, HVAC, and solar/battery installation, especially if contracts include local-hire and apprenticeship goals.


## Grid protections that matter regardless

- Confirmed utility service dates and megawatt capacity for each phase
- Developer responsibility for dedicated lines, substations, and stranded grid costs
- Minimum monthly bills, deposits, and financial guarantees
- Voltage ride-through settings and gradual power ramp-up rules
- Agreement to curtail data center load before cutting power to homes during grid emergencies
- Public interconnection, stability, harmonics, and contingency studies
- Annual public reports on actual power use, outages, and curtailments

The utility will-serve letter, load schedule, and any service agreements sit with the city utility department, the county, and the Development Authority. See our [records and officials guide](11-open-government.md) or the [contact page](/contact/) for where to send an Open Records request.
