import { describe, expect, it } from 'vitest';
import { withoutRobotCheck } from '../../scripts/prerender-clean.mjs';

describe('a prerendered page', () => {
  it('is saved without the robot check, and with everything else', () => {
    const app = '<script type="module" crossorigin src="/assets/index-abc.js"></script>';
    const saved =
      `<head><script type="text/javascript" async="" charset="utf-8" src="https://www.gstatic.com/recaptcha/releases/x/recaptcha__en.js" crossorigin="anonymous" integrity="sha384-x"></script>${app}</head>` +
      '<body><p>recaptcha</p><script src="https://www.google.com/recaptcha/api.js?onload=onloadcallback&amp;render=explicit" async=""></script></body>';
    expect(withoutRobotCheck(saved)).toBe(`<head>${app}</head><body><p>recaptcha</p></body>`);
  });
});
