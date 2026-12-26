/* What must not be saved into a prerendered page.

   The Contact form asks Google for its "I'm not a robot" script when it opens.
   Saving the page with that script already in it made every direct visit load
   it twice, and when the two crossed, the box never came up and the form could
   not be sent. (Found 26 Dec 2026: 1 visit in 8, in Chrome.) */
const ROBOT_CHECK = /<script\b[^>]*\bsrc="https:\/\/(?:www\.)?(?:google\.com|gstatic\.com|recaptcha\.net)\/recaptcha\/[^"]*"[^>]*>\s*<\/script>/gi;

export const withoutRobotCheck = (html) => html.replace(ROBOT_CHECK, '');
