/**
 * Every tool page, as plain data for the jump palette (⌘K / Ctrl+K and the search button).
 * Mirrors the Lab's own list (src/app/lab/page.tsx, which adds icons); a test checks every
 * href here is a real page in OFFLINE_ROUTES.
 */
export interface ToolEntry {
  href: string;
  title: string;
  blurb: string;
  group: string;
}

/** The places you go all the time: first in the palette before anything is typed. */
export const CORE_PAGES: readonly ToolEntry[] = [
  { href: "/", title: "Timer", blurb: "Solve and time.", group: "Go to" },
  { href: "/solves", title: "Solves", blurb: "Every solve, filter and edit.", group: "Go to" },
  { href: "/play", title: "Play", blurb: "Cube games.", group: "Go to" },
  { href: "/friends", title: "Friends", blurb: "Your friends and their solves.", group: "Go to" },
  { href: "/race", title: "Race", blurb: "Race a friend live.", group: "Go to" },
  { href: "/lab", title: "Lab", blurb: "Every analysis tool, sorted by what it is for.", group: "Go to" },
];

export const TOOLS: readonly ToolEntry[] = [
  { href: "/coach", title: "Coach", blurb: "Where your time goes, ranked by what fixing it is worth.", group: "Plan" },
  { href: "/goal", title: "Goal planner", blurb: "Pick a target time, get a phase budget from your own good days.", group: "Plan" },
  { href: "/journey", title: "Training journey", blurb: "A target and a deadline as a week-by-week road, are you on pace?", group: "Plan" },
  { href: "/progress", title: "Progress forecast", blurb: "Learning curves per phase, plateaus, and your next goal's ETA.", group: "Plan" },
  { href: "/lookahead", title: "Lookahead tradeoff", blurb: "Does turning F2L calmer shorten your next pause, and is it worth it?", group: "Where time goes" },
  { href: "/stalls", title: "Stall map", blurb: "A heatmap of where in each phase your pauses land.", group: "Where time goes" },
  { href: "/autopsy", title: "Fast vs slow autopsy", blurb: "What separates your good solves from your bad ones.", group: "Where time goes" },
  { href: "/consistency", title: "Consistency lab", blurb: "Which phase your spread comes from, and what fixing it is worth.", group: "Where time goes" },
  { href: "/stamina", title: "Warm-up and fatigue", blurb: "How long you take to warm up, and when you start to fade.", group: "Where time goes" },
  { href: "/rotations", title: "Rotation audit", blurb: "Which slots make you rotate, and what it costs (gyro).", group: "Where time goes" },
  { href: "/auf", title: "AUF audit", blurb: "Time and turns lost adjusting the last layer.", group: "Where time goes" },
  { href: "/blindspots", title: "F2L pause map", blurb: "Which hand-off between pairs stalls you, and a drill from those exact positions.", group: "Where time goes" },
  { href: "/cadence", title: "Cadence", blurb: "How steady your turn-to-turn spacing is, smooth stream or stutters.", group: "Where time goes" },
  { href: "/tilt", title: "Tilt meter", blurb: "Does a mistake early in a solve bleed into the phase right after?", group: "Where time goes" },
  { href: "/momentum", title: "Momentum meter", blurb: "Do fast solves cluster together, or is every solve independent of the last?", group: "Where time goes" },
  { href: "/coldstart", title: "Cold start tax", blurb: "Are your first few turns after a pause slower than your steady speed?", group: "Where time goes" },
  { href: "/bottleneck", title: "Bottleneck report", blurb: "Is each slow case costing you recognition time, or execution time?", group: "Where time goes" },
  { href: "/economy", title: "Move economy trend", blurb: "A learning curve for your move count, not your time.", group: "Where time goes" },
  { href: "/algspeed", title: "Alg speed check", blurb: "Which OLLs and PLLs are slow, a second look, a stop, or slow fingers.", group: "Algorithms" },
  { href: "/f2lcases", title: "F2L case consistency", blurb: "Your best turn count on each F2L case against your usual one.", group: "Algorithms" },
  { href: "/cases", title: "Case history", blurb: "Every OLL, PLL and F2L case you've had, how often, and recognise vs execute.", group: "Algorithms" },
  { href: "/gym", title: "Alg gym", blurb: "OLL/PLL drills set up on your cube, timed and checked.", group: "Algorithms" },
  { href: "/algid", title: "Alg identifier", blurb: "Do any sequence, find out exactly what it is.", group: "Algorithms" },
  { href: "/spin", title: "Spin", blurb: "Clockwise vs counter-clockwise, and which side of each axis is slower.", group: "Technique" },
  { href: "/crosscolor", title: "Cross color advisor", blurb: "How long your cross would have been on every other color.", group: "Technique" },
  { href: "/multislot", title: "Multi-slot report", blurb: "Pairs solved together vs one at a time, and which is actually faster.", group: "Technique" },
  { href: "/xcross", title: "X-Cross hunter", blurb: "Scrambles with a hidden x-cross, can you find it?", group: "Drills" },
  { href: "/rematch", title: "Rematch and ghost race", blurb: "Race any real solve on its scramble, yours, a friend's, or a pasted recon.", group: "Drills" },
  { href: "/comp", title: "Comp sim", blurb: "A full competition round: judge calls, cutoff, official average, comp tax.", group: "Drills" },
  { href: "/mistakes", title: "Mistake drills", blurb: "Your costliest mistakes, set back up on your cube to redo properly.", group: "Drills" },
  { href: "/blindcross", title: "Blind cross", blurb: "Inspect, close your eyes, solve the cross, graded turn by turn.", group: "Drills" },
  { href: "/pacer", title: "Split pacer", blurb: "Hear ahead / behind at every milestone of a solve.", group: "Drills" },
  { href: "/tempo", title: "Tempo trainer", blurb: "Solve to a metronome, every turn scored on the beat.", group: "Drills" },
  { href: "/bld", title: "BLD doctor", blurb: "Blindfolded attempts, and exactly why a DNF happened.", group: "Drills" },
  { href: "/inspection", title: "Inspection grade", blurb: "Your inspection graded from how the cross came out.", group: "Drills" },
  { href: "/satnav", title: "Solve sat-nav", blurb: "Turn-by-turn directions that recalculate when you go off-route.", group: "Live aids" },
  { href: "/timemachine", title: "Time machine", blurb: "Rewind your physical cube to any moment since you connected.", group: "Live aids" },
  { href: "/reel", title: "Solve reel", blurb: "Turn a solve, or your week's best, into a video.", group: "Live aids" },
  { href: "/ar", title: "Cube AR", blurb: "Your cube's live twin pinned onto it through the camera.", group: "Live aids" },
  { href: "/myalgs", title: "My algs", blurb: "Your real algorithms per case, detected from your solves and used everywhere.", group: "Big picture" },
  { href: "/duel", title: "DNA duel", blurb: "Your Cube DNA against a friend's, send a link, compare everything.", group: "Big picture" },
  { href: "/wrapped", title: "Cube wrapped", blurb: "Your month or year of cubing as a shareable story.", group: "Big picture" },
  { href: "/quests", title: "Quests and levels", blurb: "XP for everything you practise, and three quests a week aimed at you.", group: "Big picture" },
  { href: "/experiments", title: "Experiments", blurb: "Log a change, new cube, new alg, and test whether it really helped.", group: "Big picture" },
  { href: "/sob", title: "Sum of best", blurb: "Your best cross, pairs, OLL and PLL added up, and your golds.", group: "Big picture" },
  { href: "/luck", title: "Luck meter", blurb: "How much each solve was the scramble, and your luck-free leaderboard.", group: "Big picture" },
  { href: "/archetypes", title: "Solve archetypes", blurb: "The shapes your solves come in, clustered, and what each costs.", group: "Big picture" },
  { href: "/eventmix", title: "Event mix", blurb: "Every puzzle and category you do, ranked against your ordinary 3x3.", group: "Big picture" },
  { href: "/xray", title: "Solve x-ray", blurb: "F2L flow, last-slot oracle, alg microscope, neutrality.", group: "Big picture" },
];

export const ALL_ENTRIES: readonly ToolEntry[] = [...CORE_PAGES, ...TOOLS];
