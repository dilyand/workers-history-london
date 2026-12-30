// The tour's identity and wording. The route and its writing are in tour.js.
// After editing, run `npm run gen && npm run check`.

export const config = {
  slug: "workers-history-london",             // storage key and cache names come from this
  site: "https://www.workershistorylondon.uk", // no trailing slash
  port: 4183,                         // one port per tour: saved progress and caches belong to the address

  shortName: "Workers' History",
  tagLabel: "History tour",
  docTitle: "Workers' History London",         // browser tab, after the page name
  siteName: "Workers' History London",         // the same, on the plain pages search engines read
  homeTitle: "Workers' History London · walking tour",
  pageTitle: "Workers' History London: a self-guided walking tour",
  tripName: "Workers' History London: self-guided walking tour",
  description: "A free self-guided tour of workers' history in London: seven stops from the docks and the matchgirls' factory to the Marx Memorial Library, built for your phone.",
  summary: "In 1888 the matchgirls of Bow walked out and won. A year later the docks stopped too. This tour follows London's workers from the warehouse to the factory gate, the Cable Street mural, an anarchist bookshop and the house where Lenin's newspaper was printed.",
  llmsSummary: "A free, phone-first guide to workers' history in London, from the docks and the 1888 matchgirls' strike to Clerkenwell's radical printers, with directions, what to look for, background and opening information at each stop.",
  touristType: "People interested in labour and social history",

  year: 2026,
  author: "Dilyan Damyanov",
  repo: "https://github.com/dilyand/workers-history-london",
  reportEmail: "reports@workershistorylondon.uk", // public: where "Report a problem" sends to
  notAffiliated: "London Museum, Freedom Press, the Marx Memorial Library or any of the places it mentions",
  analytics: true,
  allowWords: ["farringdon", "estate"], // words the leftover check would otherwise reject

  // `light` must give white text a contrast of at least 4.5:1, and `ink` must read as text on the page.
  accent: { light: "#a32020", ink: "#8a1a1a", dark: "#ff9a8f", darkInk: "#ffb8b0", onDark: "#2a0505" },

  themes: {
    lede: "Keep coming back to these three themes as you go. They're always one tap away under <strong>Look for</strong>, and many of the details are tagged with the theme they show.",
    sheetLede: "Three themes to follow from the dockside to the printing house.",
  },

  map: {
    opening: null,                    // part numbers to frame at first, or null for the whole route
    note: "Pins mark stops in order; lines show sequence, not paths.",
    gpsHint: "GPS can be weak between tall buildings, so try in the open.",
    bounds: [[51.49, -0.155], [51.575, -0.01]], // [south, west], [north, east]: coordinates outside are mistakes
    officialMap: null,
  },

  today: {
    notes: [
      { day: 0, text: "On Sundays Freedom Bookshop usually shuts at 16:00 and Whitechapel Market doesn't trade." },
      { day: 1, text: "The Marx Memorial Library's Monday tour is usually at noon, too early for this route. Skip the last stop and finish at Clerkenwell Green." },
    ],
  },

  finish: {
    eyebrow: "The end of the tour",
    heading: "Back to Farringdon station",
    nextTitle: "Finish at Farringdon station",
    nextText: "",
  },
};
