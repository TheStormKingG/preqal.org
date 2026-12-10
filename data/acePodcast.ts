/* ACE Podcast episodes, newest last. Every episode lives on the ACE Podcast
   Facebook page. The site plays Facebook's own embedded player, so each play
   here counts as a view on the post, and Like, Comment and Share send the
   visitor to that post. To add an episode, append one entry and drop two
   stills in public/ace/ (a 16:9 "wide" and a 2:3 "tall"). */

export const ACE_FACEBOOK_PAGE = 'https://www.facebook.com/achancetoelevate';

export interface AceEpisode {
  /** Short id used in the page address, e.g. /ace/?ep=farm-to-shelf */
  slug: string;
  /** "Intro" or "Episode 3" */
  label: string;
  /** Position in the series, 0 for the intro */
  number: number;
  title: string;
  /** One or two plain sentences, drawn from the Facebook caption */
  summary: string;
  topic: string;
  minutes: number;
  /** Running time as Facebook shows it */
  duration: string;
  /** Date posted to Facebook (YYYY-MM-DD) */
  posted: string;
  /** The episode's Facebook post */
  facebookUrl: string;
  wide: string;
  tall: string;
  /** False when Facebook refuses to play it off Facebook (usually licensed
      music in the video). The page then sends viewers to the post instead. */
  embeddable?: boolean;
}

export const ACE_EPISODES: AceEpisode[] = [
  {
    slug: 'the-goal-was-never-medicine',
    label: 'Intro',
    number: 0,
    title: 'The Goal Was Never Medicine',
    summary:
      'Many people know Dr. Gravesande as a doctor. That was never the goal. This ten-minute intro explains why ACE exists and who it is for.',
    topic: 'Meet the host',
    minutes: 10,
    duration: '9:45',
    posted: '2026-12-04',
    // Re-uploaded 2026-12-10 without the licensed music so it can play on
    // the site. Date kept at the first release so Episode 3 stays newest.
    facebookUrl: 'https://www.facebook.com/reel/1690439235904164/',
    wide: '/ace/ep0-wide.webp',
    tall: '/ace/ep0-tall.webp',
  },
  {
    slug: 'life-after-oil',
    label: 'Episode 1',
    number: 1,
    title: 'Life After Oil',
    summary:
      'Oil will not last forever, and Trinidad has already lived through the whole cycle. What should Guyana build now, before the oil runs out?',
    topic: 'Oil money',
    minutes: 17,
    duration: '17:00',
    posted: '2026-12-04',
    facebookUrl: 'https://www.facebook.com/reel/1151522997464034/',
    wide: '/ace/ep1-wide.webp',
    tall: '/ace/ep1-tall.webp',
  },
  {
    slug: 'before-disaster-hits',
    label: 'Episode 2',
    number: 2,
    title: 'Before Disaster Hits',
    summary:
      'The time to get ready for a disaster is before it hits. Floods, oil price jumps and wars far away all reach our kitchens and our businesses, so this episode looks at what a real plan needs to cover.',
    topic: 'Disaster readiness',
    minutes: 19,
    duration: '18:30',
    posted: '2026-12-05',
    facebookUrl: 'https://www.facebook.com/reel/29237089415920334/',
    wide: '/ace/ep2-wide.webp',
    tall: '/ace/ep2-tall.webp',
  },
  {
    slug: 'from-farm-to-shelf',
    label: 'Episode 3',
    number: 3,
    title: 'From Farm to Shelf',
    summary:
      'Most of the food Guyana sells abroad leaves as raw rice and paddy, while the money sits in the jar, the label and the brand. This episode covers what it takes for Guyanese food to reach a shelf overseas.',
    topic: 'Food and farming',
    minutes: 20,
    duration: '20:16',
    posted: '2026-12-09',
    facebookUrl: 'https://www.facebook.com/61597143089064/videos/1485092950483624/',
    wide: '/ace/ep3-wide.webp',
    tall: '/ace/ep3-tall.webp',
  },
];

/** Newest first, for the "new episodes" row and the banner. */
export const aceNewestFirst = (): AceEpisode[] =>
  [...ACE_EPISODES].sort((a, b) => b.posted.localeCompare(a.posted) || b.number - a.number);

/** Facebook's embedded video player for one episode, sized to the box it
    sits in. Facebook lays the player out for the width it is told, so a
    width larger than the box zooms the video and crops its edges. No
    autoplay: Facebook starts autoplayed videos muted, and browsers only
    allow sound when the viewer taps play inside the player itself. */
export const aceEmbedSrc = (ep: AceEpisode, width: number, height: number): string =>
  `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(ep.facebookUrl)}&show_text=false&width=${width}&height=${height}`;

/** Facebook's share window for one episode's post. */
export const aceShareUrl = (ep: AceEpisode): string =>
  `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(ep.facebookUrl)}`;
