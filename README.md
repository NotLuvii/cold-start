# Cold Start

How early do you need to go out and clear the car? Cold Start follows the forecast from the moment you park, works out how much
frost, snow or ice will be on the car by morning, and counts back from when you leave.

**Use it: https://notluvii.github.io/cold-start/**

```
npm install
npm run dev      # the page
npm test         # frost, snow, ice and timing
npm run build    # a static site in dist/
```

TypeScript and Vite, with no other libraries, no account and no server.

## What to do

Set the town, when you leave and where the car is parked. It remembers them on your device. Pick another morning to see the days
ahead, and move along the chart to see the night hour by hour. You can scrape the windscreen, too.

## How it works

All in `src/frost.ts`, one hour at a time.

- **How cold the glass gets.** On a clear night a windscreen loses heat to the sky and drops below the air around it, which is
  why it can frost over when it's 2° out. Wind and cloud both cut that. A carport stops most of it.
- **Frost.** Moisture moves from the air to the glass whenever the glass is colder than the dew point. Freezing gives off heat,
  which slows more frost, so the two are worked out together.
- **Snow** piles up, settles and melts. Sticky snow takes longer to shift.
- **Ice** comes from freezing rain, or from rain on glass that's below zero.
- **Block heater:** at −15° or below, it gives a time two hours before you head out. Natural Resources Canada says two hours is
  more than enough, so there's no need to leave it on all night. The −15° line is my own rule of thumb.
- **Warming up** is kept to 2 or 3 minutes, also following Natural Resources Canada. Driving gently warms a car better than idling.

## Known limitations

- The minutes for each job are my estimates for one person with a brush and scraper. Nobody has timed them.
- The frost physics is standard, but it hasn't been compared with real windscreens. Trees and houses near the car matter, and it
  can't see them.
- It assumes the car is clear when you park.
- Mornings further ahead are less certain, like any forecast.
- Don't drive with only a peephole cleared. Clear all the glass, the lights and the roof.

## Credits

Weather and place search: Open-Meteo, CC BY 4.0. Your town is sent to them to get its forecast. Typeface: Figtree, SIL Open Font
License 1.1. Advice: Natural Resources Canada,
[idling facts](https://oee.nrcan.gc.ca/transportation/idling/facts.cfm?attr=29).
