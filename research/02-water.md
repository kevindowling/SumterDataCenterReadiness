# Could it strain the water system?

## Summary

Yes, if the planned 400 MW IT load relies on evaporative cooling. Dry cooling and evaporative cooling use vastly different amounts of water, and the developer has yet to publish a final cooling design.

## The local water baseline

| Measure | Amount | Context |
|---|---:|---|
| City annual-average groundwater permit limit | 3.75 MGD | [Legal withdrawal limit](https://epd.georgia.gov/watershed-protection-branch-lists); does not guarantee spare capacity for a new customer |
| City monthly-average permit limit | 4.2 MGD | Allows a higher single-month average than the annual cap |
| Advertised average city water use | ~2.5 MGD | [Development Authority figure](https://www.selectsumter.com/sites-buildings); year of measurement unstated |
| City withdrawal in 2020 | 2.22 MGD | [Historical USGS figure](https://www.usgs.gov/data/estimate-georgia-water-use-data-county-2020), prior to current 2026 demand |
| Advertised water-plant capacity | 7 MGD | Plant treatment rating, which differs from permitted or sustainable well yield |

The advertised 2.5 MGD demand is about **1.25 MGD** below the annual permit limit. That arithmetic does not account for peak demand, leakage, fire flow, drought, existing commitments or well limitations.

## Cooling designs

### Dry cooling

A sealed loop carries heat to [radiator-like dry coolers](https://www.ashrae.org/technical-resources/ai-data-center-framework/integrated-design-principles) and rejects it to outdoor air. Ordinary cooling-water consumption can be near zero, although the site still needs water for initial fill, maintenance, humidification, cleaning, employees, landscaping, and fire protection.

### Evaporative cooling

A cooling tower rejects heat by evaporating water. It continuously needs makeup water and also discharges concentrated blowdown. An internal server-water loop may be “closed” while the final outdoor heat-rejection system still consumes substantial water.

### What the agreement already settles, and what it does not

The [signed development agreement](09-development-agreement.md) prohibits open-loop and once-through cooling and requires closed-loop cooling or other technology “designed to minimize water consumption” (§11). It also bars private water wells and private sanitary sewer, requiring Liberty to apply to the City of Americus for service (§5(C)). These terms rule out once-through cooling and place demand on the city system instead of private wells.

The agreement does not cap consumption. “Closed-loop” describes the circuit, and a closed circuit may still reject heat through evaporation. The agreement contains no water balance.

The August 18 draft said nothing about water. The [city code addition signed October 22, 2026](/research/ordinance-chapter-14-data-centers-signed-2026-10-22.pdf) does (Sec. 14-408):

- Before a site plan is approved, the applicant must submit an analysis of raw water needs, including the quantity required.
- Evaporative cooling that replaces more than 10% of system capacity in any twelve-month period is not permitted. Closed-loop cooling "or its equivalent" is required; anything else needs a variance.
- Before a permit, an independent third-party engineering firm must estimate annual water use in a hydrogeologic study, compared with the property's prior use or similar nearby areas.
- Treatment, discharge and sewer plans go to the city and to Georgia EPD; the cost of connecting is the developer's.

What it still lacks: a cap in gallons, any tie to the city's 3.75 MGD withdrawal permit, and a capacity certification from the water system. The 10% rule limits *replacement* water against *system capacity*, so its real effect depends on how large the system is. This ordinance applies to plans submitted on or after its effective date (Section 3); whether Liberty's plans fall under it is not yet known.

## Reference scenario (example math, not a site forecast)

The [Department of Energy publishes](https://www.energy.gov/cmei/femp/estimating-methods-determining-end-use-water-consumption) a full-load table of cooling-tower water use in gallons per day, indexed by chiller tonnage and by **cycles of concentration**: how many times water goes around the loop before it is discharged as blowdown. Fewer cycles means more blowdown and more makeup water. The table runs from 3 cycles to 8.

That table is indexed by tons, and a data center is described in megawatts, so getting from one to the other takes three steps. Each can be checked with a calculator:

1. **Megawatts to tons.** One megawatt of IT heat is 3.412 million Btu per hour; one ton of cooling is 12,000 Btu per hour. So 1 MW ≈ 284 tons, and a 25 MW load is about 7,100 tons.
2. **Tons to gallons.** The DOE table, at 24-hour operation, works out to about **54.8 gallons per ton per day at 3 cycles** (its 100-ton entry is 5,480 gal/day) and about **43.8 at 6 cycles**, consistent with its 5-cycle and 8-cycle entries, which come to 45.9 and 41.9 gallons per ton per day.
3. **Cycles set the width of the band.** The range below is that table read from 6 cycles at the efficient end down to 3 at the water-hungry end.

| Constant IT heat load | Evaporative makeup water | Annual amount |
|---:|---:|---:|
| 25 MW | 0.31–0.39 MGD | 114–142 million gal. |
| 50 MW | 0.62–0.78 MGD | 227–284 million gal. |
| 100 MW | 1.25–1.56 MGD | 455–569 million gal. |
| 200 MW | 2.49–3.12 MGD | 0.91–1.14 billion gal. |
| 400 MW | 4.98–6.24 MGD | 1.82–2.28 billion gal. |

For the 25 MW row: 25 MW × 284 tons/MW = 7,108 tons. At 43.8 gal/ton/day, that is 311,000 gallons a day; at 54.8, it is 389,000. The annual column multiplies the daily figure by 365.

These numbers assume round-the-clock full load with all IT heat rejected through cooling towers. The 400 MW line applies the published IT load to that same DOE table to show scale, rather than predicting what Liberty will actually use. Weather, server utilization, economizers, and dry or hybrid cooling designs can lower water demand significantly.

## Other water risks

- Well drawdown affecting city or private residential wells
- Diesel, transformer-fluid, or chemical spills
- Runoff from firefighting operations
- Cooling-water treatment chemicals and blowdown discharge
- Construction runoff, erosion, and concrete washout
- Old or poorly sealed wells acting as paths for contamination

## Questions to ask

1. What exact outdoor cooling equipment will the facility use?
2. What are the expected average-day, peak-day, peak-month, and annual water totals at full buildout?
3. Will the campus rely solely on city water, or also use reclaimed water or another source?
4. Has Americus certified water capacity after accounting for summer peak use, leaks, drought, fire flow, and existing customers?
5. Where will blowdown water be discharged, and what chemicals will it contain?
6. What does an independent pumping and drawdown study predict for nearby wells?

The cooling design, water balance, and city capacity certification belong in city and Development Authority files. See our [records and officials guide](11-open-government.md) or the [contact page](/contact/) for how to request them.

## Historical groundwater context

An [older USGS report](https://pubs.usgs.gov/of/1996/ofr96-483/pdf/ofr96-483.pdf) documented a small Providence-aquifer cone of depression around Americus, while finding that groundwater across the wider study area was not heavily impaired at 1990 pumping levels. Since that data is more than thirty years old, it points to the need for an up-to-date hydrogeologic study before adding a major water user.
