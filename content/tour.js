// The route and its writing. Field-by-field notes are in README.md.

const LM = "https://www.londonmuseum.org.uk/";
const MML = "https://www.marx-memorial-library.org.uk/";
const NA = "https://www.nationalarchives.gov.uk/explore-the-collection/stories/";
const TFL = { label: "TfL status", url: "https://tfl.gov.uk/tube-dlr-overground/status/" };
const STRIKES = { label: "London Museum: the 1889 dockers' and tailors' strikes", url: `${LM}blog/the-1889-london-dockers-and-tailors-strikes/` };
const SURVEY = { label: "Survey of London: Clerkenwell Green", url: "https://www.british-history.ac.uk/survey-london/vol46/pp86-114" };

export const meta = {
  title: "Workers' History London",
  subtitle: "A self-guided walking tour",
  intro: [
    "In July 1888 about 1,400 women and girls walked out of a match factory in Bow. Three weeks later they had won. The next summer the London docks stopped as well.",
    "These were people the older craft unions had mostly left out: casual dockers hired by the hour, teenage factory girls, tailors in back-room workshops. Their strikes helped start what became known as New Unionism.",
    "This tour begins where the goods came in, at a warehouse on the docks. It goes on to the factory gate in Bow, the mural of the day the East End blocked a fascist march, and two places that kept radical ideas in print.",
  ],
  facts: [
    { label: "Duration", value: "About 7 hours 10 minutes, including lunch. About 6 hours if you finish at Clerkenwell Green" },
    { label: "Walking", value: "About 6 km, plus one DLR and two Tube journeys" },
    { label: "Start", value: "West India Quay DLR station" },
    { label: "Finish", value: "Farringdon station" },
    { label: "Best day", value: "Thursday, with a library tour booked. Any other day works without the last stop" },
    { label: "Cost", value: "Free, apart from the library tour, which is paid" },
  ],
  plannedStart: "09:55",
  finishWalk: "About 5 minutes' walk",
  start: { name: "West India Quay DLR station", short: "West India Quay", coords: [51.50703, -0.02031] },
  finish: { name: "Farringdon station", short: "Farringdon", coords: [51.52012, -0.10474] },
};

export const beforeYouGo = [
  { id: "library", title: "Book the library tour first", text: "The Marx Memorial Library is seen on a guided tour, usually on Thursdays at 16:00. Each tour takes only 10 people. Choose your date around it.", link: { label: "Dates and booking", url: MML } },
  { id: "works", title: "Check the library is running tours", text: "The library has announced building works from autumn 2027, with no tours while they last. The rest of the route works without it.", link: { label: "Library news", url: MML } },
  { id: "trains", title: "Check the DLR and Tube", text: "You need the DLR to Stratford, then the District and Hammersmith & City lines.", link: TFL },
];

export const themes = [
  { id: "numbers", name: "Strength in numbers", short: "Strength in numbers", icon: "people", text: "One docker or one match-packer could be replaced by the next morning. Hundreds together could not. Look for the places that brought people together, and what they did with it." },
  { id: "remembered", name: "Who gets remembered", short: "Who gets remembered", icon: "star", text: "The factory owner's statue went up in 1882. The strikers' plaque took until 2022. See who is honoured at each stop, who paid for it, and who has answered back." },
  { id: "word", name: "Spreading the word", short: "Spreading the word", icon: "megaphone", text: "Posters, pamphlets, newspapers, a painted wall. A strike or a march needs people to hear about it. Notice how the message travelled." },
];
export const themesOutro = "Docks and factories put workers side by side. Print carried what they learned to people who weren't there.";

export const shortOnTime = [
  "<strong>No library ticket:</strong> skip the last stop and finish at Clerkenwell Green. You can still see the library from the street, and Farringdon station is about five minutes away.",
  "<strong>About five hours:</strong> finish after Freedom Bookshop. Aldgate East station is a minute from the alley.",
  "<strong>Only the morning:</strong> finish at the match works. Bow Road station is about 15 minutes' walk away.",
  "<strong>Heavy rain:</strong> take the Windrush line from Whitechapel to Shadwell for the mural, and keep the outdoor stops short.",
];

export const parts = [
  { n: 1, title: "Docks and matches", blurb: "A sugar warehouse, an unloved statue and a factory gate." },
  { n: 2, title: "Whitechapel and Cable Street", blurb: "Lunch, a giant mural and an anarchist bookshop." },
  { n: 3, title: "Print and education", blurb: "A meeting place for protest, and the library beside it." },
];

export const stops = [
  {
    id: "docklands", part: 1, title: "West India Quay and London Museum Docklands", tagline: "Where the goods came in",
    duration: "75 min", stay: 75, outside: 5, coords: [51.50745, -0.02386], access: "free",
    getThere: [
      "From West India Quay station, walk west along the quay with the water on your left. The museum entrance is in the long brick warehouse on your right, about three minutes away.",
      "From Canary Wharf station, allow about seven minutes. The museum's page lists the best exit for each line.",
    ],
    onArrival: [
      "Spend five minutes on the quay before you go in.",
      "Inside, start with <em>No. 1 Warehouse</em> on the third floor. Then go to <em>Warehouse of the World</em> on the second floor, which covers the 1889 strike.",
    ],
    lookFor: { label: "Look for", items: [
      { id: "doc-bays", text: "From the quay: the long, repeating rows of openings. Goods were hoisted from the dockside to every floor, so each one meant hands to do the lifting.", themes: ["numbers"] },
      { id: "doc-grilles", text: "The iron grilles on the windows. The cargo was worth guarding, even from the people who carried it." },
      { id: "doc-loophole", text: "In <em>No. 1 Warehouse</em>: the beam scales hanging from the roof timbers, and the loophole door, where cargo came in from below." },
      { id: "doc-strike", text: "In <em>Warehouse of the World</em>: how the 1889 strike is told. The dockers wanted sixpence an hour, the \"dockers' tanner\".", themes: ["word"] },
    ] },
    context: [
      "West India Docks opened in 1802 to handle sugar, rum and other cargoes. Enslaved people in the Caribbean grew much of that sugar, so this story of labour starts across the Atlantic.",
      "By the 1880s most London dockers were casual. Each morning a crowd gathered at the gates, and a foreman picked out the few he wanted, often for only a few hours.",
      "In August 1889 they stopped work. Up to 75,000 men came out, and the port froze. They marched through the City with bands and banners, and £30,000 arrived from supporters in Australia. After about five weeks they had their sixpence.",
    ],
    hours: { daily: "10:00-17:00" },
    closures: [{ from: "2027-12-24", to: "2027-12-26" }],
    hoursNote: "Usually open every day except 24–26 December. The galleries start to clear about 20 minutes before closing.",
    practical: [
      "Free, with no booking. There are lifts, toilets, lockers and a café.",
      "The quay is cobbled in places. There's an easier entrance on Hertsmere Road, at the back.",
    ],
    nearby: [{ title: "If you have longer", text: "<em>London, Sugar &amp; Slavery</em> explains how the city profited from slavery, and how enslaved people resisted it." }],
    sources: [
      { label: "London Museum Docklands: plan your visit", url: `${LM}docklands/visit/` },
      { label: "London Museum: No. 1 Warehouse", url: `${LM}docklands/free-galleries/no-1-warehouse/` },
      { label: "London Museum: Warehouse of the World", url: `${LM}docklands/free-galleries/warehouse-of-the-world/` },
      { label: "London Museum: London, Sugar & Slavery", url: `${LM}docklands/free-galleries/london-sugar-slavery/` },
      STRIKES,
    ],
  },
  {
    id: "gladstone", part: 1, title: "Gladstone's red hands", tagline: "The factory owner's gift",
    duration: "10 min", stay: 10, coords: [51.52843, -0.01789], access: "outdoor",
    leg: {
      mode: "dlr", minutes: 24,
      steps: [
        "Walk back along the quay to <strong>West India Quay</strong>.",
        "Take a DLR train towards <strong>Stratford</strong> and get off at <strong>Bow Church</strong>, about eight minutes away.",
      ],
      ifDisrupted: ["Take the Jubilee line from <strong>Canary Wharf</strong> to <strong>West Ham</strong>, then the District line west to <strong>Bow Road</strong>. Walk east along Bow Road to the church. Allow about 25 minutes extra."],
      link: TFL,
    },
    getThere: ["Outside the station, walk <strong>east</strong> along Bow Road towards the old church, which stands on an island in the middle of the traffic. It's about four minutes. The statue is in front of the church, on the side nearest you."],
    onArrival: ["Use the crossings: traffic passes on both sides. Look at his hands first."],
    lookFor: { label: "Look for", items: [
      { id: "gla-hands", text: "Red paint on his outstretched hand. It has been cleaned off and repainted many times, as a tribute to the matchgirls. Nobody has said for certain who does it.", themes: ["remembered"] },
      { id: "gla-gift", text: "The inscription at the back of the plinth. It calls the statue a gift to the east of London from Theodore H. Bryant, of the match firm Bryant &amp; May.", themes: ["remembered"] },
    ] },
    context: [
      "William Gladstone was Prime Minister when this was unveiled in August 1882. The match workers told a different story about the gift: that a shilling had been docked from their wages to pay for it.",
      "The writer Annie Besant reported that some of them came to the unveiling with stones in their pockets, and that some cut their arms and let the blood run on to the plinth. It's her account, and hard to prove. The red paint keeps it alive.",
    ],
    sources: [
      { label: "London Remembers: the Gladstone statue", url: "https://www.londonremembers.com/memorials/gladstone-statue-at-bow-church" },
      { label: "The Matchgirls Memorial: the red hands", url: "https://www.matchgirls1888.org/post/the-red-hands-of-the-bow-gladstone-statue" },
    ],
  },
  {
    id: "match-works", part: 1, title: "Bryant & May match works", tagline: "Where the matchgirls walked out",
    duration: "25 min", stay: 25, travel: 8, coords: [51.53115, -0.02222], access: "exterior",
    getThere: ["Walk back west along Bow Road and turn right into <strong>Fairfield Road</strong>. Follow it under the railway bridge. The red-brick works are on the right just after it. Stop by the lodge with the blue plaque."],
    onArrival: ["This is now Bow Quarter, a private housing estate. See it from the pavement on Fairfield Road."],
    lookFor: { label: "Look for", items: [
      { id: "mat-plaque", text: "The blue plaque on the lodge. It names the strike, but none of the strikers. It went up in 2022, 134 years afterwards.", themes: ["remembered"] },
      { id: "mat-tower", text: "The brick water tower and the big blocks behind the lodge. Imagine this street as the shift walked out and nobody went back in.", themes: ["numbers"] },
      { id: "mat-gate", text: "The gates and the pavement. In June 1888 Annie Besant and Herbert Burrows stood outside the works handing leaflets to women on their way home.", themes: ["word"] },
    ] },
    context: [
      "The pay was low, and it was cut by fines for things like dirty feet, an untidy bench or talking. The white phosphorus in the matches could also cause \"phossy jaw\", a disfiguring and sometimes deadly disease.",
      "Besant exposed all this in her paper, <em>The Link</em>. The firm pressed the women to deny it. They refused, and some were sacked. Around 1,400 walked out. Besant is often given the credit, but the workers started the strike themselves.",
      "Within about three weeks the fines were gone and the firm had recognised their union. Sarah Chapman, one of the leaders, became its president. Many of the women were the wives, daughters and sisters of dockers, and in 1889 the dockers were told to remember the match girls.",
    ],
    sources: [
      { label: "English Heritage: the Match Girls' Strike", url: "https://www.english-heritage.org.uk/visit/blue-plaques/match-girls-strike/" },
      { label: "National Archives: the 1888 matchgirls' strike", url: `${NA}1888-matchgirls-strike/` },
    ],
  },
  {
    id: "lunch", part: 2, kind: "break", title: "Lunch in Whitechapel", tagline: "Around the market",
    duration: "50 min", stay: 50, coords: [51.51935, -0.06], access: "outdoor",
    leg: {
      mode: "tube", minutes: 30,
      steps: [
        "Go back down Fairfield Road and turn right along Bow Road. <strong>Bow Road</strong> station is on the left, about 15 minutes' walk in all.",
        "Take a <strong>District</strong> or <strong>Hammersmith &amp; City</strong> train west to <strong>Whitechapel</strong>, about seven minutes.",
      ],
      ifDisrupted: ["Bus 25 runs along Bow Road to Whitechapel. Check the stop and the times first."],
      link: TFL,
    },
    getThere: ["Leave the station on to Whitechapel Road. The market and plenty of places to eat are right outside."],
    context: ["These streets had a great strike of their own. In 1889, while the docks were stopped, about 10,000 Jewish tailors walked out of the small workshops around Whitechapel. They wanted a 12-hour day with proper meal breaks. Their posters were printed in English and Yiddish, and money sent for the dockers helped to feed them too."],
    hoursNote: "Whitechapel Market usually trades Monday to Saturday.",
    sources: [STRIKES],
  },
  {
    id: "cable-street", part: 2, title: "Cable Street mural", tagline: "They shall not pass",
    duration: "25 min", stay: 25, travel: 21, coords: [51.51088, -0.05885], access: "outdoor",
    getThere: [
      "Turn right out of the station along Whitechapel Road, then left down <strong>New Road</strong>. Cross Commercial Road and carry on down <strong>Cannon Street Road</strong>. Turn left into <strong>Cable Street</strong>. The mural is on the right, on the side of the old town hall.",
      "In the rain, take the Windrush line one stop to <strong>Shadwell</strong>, then walk west along Cable Street. The town hall is on the left, with the mural on its far side.",
    ],
    onArrival: ["Start back on the pavement to take in the whole wall. Then go closer, or into St George's Gardens behind the town hall for a view from the side."],
    lookFor: { label: "Look for", items: [
      { id: "cab-swirl", text: "The way the whole street bends and spins. The first artist, Dave Binnington, planned it as a vortex that pulls everyone in.", themes: ["numbers"] },
      { id: "cab-banners", text: "The red banners in the crowd. One belongs to the Independent Labour Party. Find the one telling Mosley he shall not pass.", themes: ["word"] },
      { id: "cab-horses", text: "The police horses near the bottom, and the things being thrown from the windows above them." },
      { id: "cab-gyro", text: "The strange aircraft high up on the right: a police autogiro, an early cousin of the helicopter, watching from overhead." },
    ] },
    context: [
      "On 4 October 1936 Oswald Mosley planned to march his British Union of Fascists through the East End, where many Jewish families lived. About 100,000 people had signed a petition to ban the march. The government let it go ahead.",
      "Crowds blocked the way at Aldgate, so the police tried Cable Street. Jewish residents, Irish dockers, communists and trade unionists held it with barricades, including an overturned lorry. Most of the fighting was with the police, not the fascists. In the end the police turned the march away.",
      "It wasn't the end of the story. Fascist membership in the East End rose in the weeks afterwards. The mural has had its own battles: it was vandalised before it was finished, completed by Paul Butler, Desmond Rochfort and Ray Walker in 1983, and attacked and repaired several times since.",
    ],
    sources: [
      { label: "National Archives: the Battle of Cable Street", url: `${NA}the-battle-of-cable-street/` },
      { label: "For Walls With Tongues: the mural's artists", url: "https://www.forwallswithtongues.org.uk/artists/cable-street-dave-binnington-savage-des-rochford-paul-butler-ray-walker/" },
      { label: "London Remembers: the Cable Street mural", url: "https://www.londonremembers.com/memorials/cable-street-mural" },
    ],
  },
  {
    id: "freedom", part: 2, title: "Freedom Bookshop", tagline: "Anarchists in Angel Alley",
    duration: "25 min", stay: 25, travel: 20, coords: [51.51605, -0.07055], access: "free",
    getThere: ["Go back along Cable Street and turn right up <strong>Cannon Street Road</strong>. Turn left on to <strong>Commercial Road</strong>, then right into <strong>White Church Lane</strong>. At Whitechapel High Street, turn left and cross over. <strong>Angel Alley</strong> is a narrow opening beside the Whitechapel Gallery, at number 84b. The shop is a short way down it."],
    onArrival: ["Look at the portraits in the alley, then go in and browse. You don't have to buy anything."],
    lookFor: { label: "Look for", items: [
      { id: "fre-faces", text: "The panel of 36 black-and-white portraits in the entrance to the alley. They're in order of first name. Find Emma, Louise and Peter: Goldman, Michel and Kropotkin.", themes: ["remembered"] },
      { id: "fre-shelves", text: "Pamphlets, zines and journals beside the books. They're cheap to make and easy to pass on.", themes: ["word"] },
      { id: "fre-shutters", text: "The bars and metal shutters on the windows. The shop has needed them." },
    ] },
    context: [
      "Anarchists want a society run by free cooperation, without bosses or governments. Charlotte Wilson, Peter Kropotkin and others started the newspaper <em>Freedom</em> in London in 1886, two years before the matchgirls' strike.",
      "The press has been in this building since 1968. It was firebombed in 1993, after attacks by the neo-fascist group Combat 18, and set on fire again in 2013. After the second fire, well over a hundred people came to help clear up.",
    ],
    hours: { "mon-sat": "12:00-18:00", sun: "12:00-16:00" },
    hoursNote: "Usually open every afternoon. It sometimes closes for a few days around New Year.",
    sources: [
      { label: "Freedom Press: about", url: "https://freedompress.org.uk/about/" },
      { label: "Whitechapel Gallery: the anarchist portraits", url: "https://www.whitechapelgallery.org/learn/public-realm-projects/angel-alley/angel-alley-history/angel-alley-anarchist-murals/" },
      { label: "Radical Booksellers map: Freedom Press", url: "https://map.radicalbooksellers.co.uk/explore/freedom-press/" },
      { label: "Spitalfields Life: the 2013 fire", url: "https://spitalfieldslife.com/2013/02/08/fire-attack-at-the-freedom-press/" },
    ],
  },
  {
    id: "clerkenwell-green", part: 3, title: "Clerkenwell Green", tagline: "Where the crowds gathered",
    duration: "10 min", stay: 10, coords: [51.52275, -0.10555], access: "outdoor",
    leg: {
      mode: "tube", minutes: 25,
      steps: [
        "Turn left out of Angel Alley. <strong>Aldgate East</strong> station is almost next door.",
        "Take a westbound <strong>Hammersmith &amp; City</strong> train to <strong>Farringdon</strong>, about 11 minutes. District line trains use the same platform but don't go there.",
      ],
      ifDisrupted: ["Walk west to <strong>Aldgate</strong>, about 12 minutes, and take a Circle or Metropolitan line train to Farringdon."],
      link: TFL,
    },
    getThere: ["If the <strong>Turnmill Street</strong> exit is open, use it and turn left. If not, leave by Cowcross Street, turn left, then left again into Turnmill Street. Follow it north, then turn right into Clerkenwell Green."],
    onArrival: ["Don't expect grass. Stand in the open space in the middle and picture it full."],
    lookFor: { label: "Look for", items: [
      { id: "gre-space", text: "The size of the open space. Speakers stood on carts here, and night meetings were lit by torches. Crowds ranged from a hundred or two to several thousand.", themes: ["numbers"] },
      { id: "gre-sessions", text: "The grand stone building at the west end: the old Sessions House, a courthouse. Police waited inside it during protest meetings." },
      { id: "gre-library", text: "The pale building with a triangular pediment and a red door, on the north side. That's the Marx Memorial Library, your last stop. The disc at the top gives two dates, 1737 and 1969. Most of the front is a 1960s reconstruction.", themes: ["remembered"] },
    ] },
    context: [
      "Clerkenwell was full of skilled workers, such as watchmakers, whose trades could collapse with a change in the law. They had reasons to argue. Chartists met here in the 1830s and 1840s to demand the vote.",
      "Between 1867 and 1870 the police listed 36 potentially dangerous political meetings in London. Twenty were on this Green.",
      "In November 1887 William Morris spoke here to about 5,000 people, then led them towards Trafalgar Square. Police attacked the march, on a day remembered as Bloody Sunday. The matchgirls walked out eight months later.",
    ],
    sources: [SURVEY, { label: "Marx Memorial Library: Radical Clerkenwell", url: `${MML}special-collections-and-subject-guides/radical-clerkenwell` }],
  },
  {
    id: "marx-library", part: 3, title: "Marx Memorial Library", tagline: "A school, a press, a library",
    duration: "1 hour", stay: 60, travel: 1, coords: [51.52293, -0.10572], access: "ticketed", optional: true,
    booking: { time: "16:00", arriveEarly: 5, required: true, url: MML, label: "Dates and booking" },
    getThere: ["Cross to the red door at <strong>37a Clerkenwell Green</strong>, on the north side."],
    onArrival: ["Be at the door about five minutes early. What you see inside can vary from tour to tour. Without a ticket, finish here with a look at the front."],
    lookFor: { label: "Look for", items: [
      { id: "lib-fresco", text: "The huge fresco in the first-floor library. A giant worker breaks up the old order while Marx, Lenin, William Morris and others look on. Jack Hastings, who had worked for Diego Rivera, painted it in 1935.", themes: ["numbers"] },
      { id: "lib-iskra", text: "The copy of <em>Iskra</em> in the Lenin Room. The name means \"Spark\". It was smuggled politics on newsprint, and 17 issues were printed in this building.", themes: ["word"] },
      { id: "lib-room", text: "The Lenin Room itself, laid out as a memorial. See if your guide mentions the doubt about it (more under Background).", themes: ["remembered"] },
      { id: "lib-cellar", text: "The brick-vaulted cellars, if your tour goes down to them. They're older than the house, and nobody is sure where they came from." },
    ] },
    context: [
      "The house was built in the 1730s as a school for the children of poor Welsh families. From 1872 it was a radical club. In 1893 socialists turned it into a printing works, the Twentieth Century Press, and William Morris guaranteed the first year's rent.",
      "Lenin edited <em>Iskra</em> here in 1902 and 1903, squeezed into a corner behind a thin partition. The room now named after him can't be the one: it was only created in about 1932. He may have worked in an earlier office partly on the same spot.",
      "In 1933, fifty years after Marx died, the building became a library and workers' school. Evening classes taught science, history and political economy to people who had been at work all day.",
    ],
    hours: { thu: "15:00-17:00" },
    closures: [{ from: "2027-03-18", to: "2027-03-18", reason: "The library has no tour that Thursday." }],
    hoursNote: "Tours are usually on Thursdays at 16:00 and Mondays at noon, on booked dates only. The library plans no tours during building works from autumn 2027.",
    practical: [
      "Tours are paid, last about an hour and take up to 10 people.",
      "There's no lift and no step-free toilet. Contact the library before booking if that matters to you.",
    ],
    sources: [
      { label: "Marx Memorial Library: visiting", url: MML },
      { label: "Marx Memorial Library: our history", url: `${MML}about/our-history` },
      SURVEY,
    ],
  },
];

export const finish = {
  getThere: ["Walk back to the west end of the Green and turn left into Turnmill Street. The station is at the far end, on the right. The Elizabeth line, Thameslink and three Tube lines all stop here."],
  travel: 5,
  extensions: {
    title: "Another day: Marx's grave",
    intro: "Karl Marx is buried across town, in Highgate Cemetery. It's a trip of its own rather than an extra hour today.",
    items: [
      { name: "Highgate Cemetery", distance: "About 45 minutes away by Tube and bus", coords: [51.5669, -0.1471], mode: "transit", text: "Entry is paid, and the cemetery usually opens every day except Christmas Day and Boxing Day. It shuts earlier for part of the year. <a href=\"https://highgatecemetery.org/visit\" target=\"_blank\" rel=\"noopener\">Hours and tickets</a>." },
    ],
    outro: "",
  },
};
