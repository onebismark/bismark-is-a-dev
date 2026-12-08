// The birthday website (onebismark/birthday), controlled from the dashboard at ctrl.lordbismark.me/birthday.
//
// Its settings are saved in the `settings` table under the key "birthday", which (unlike the other
// settings) visitors can't read directly: the secret word is in there. The birthday site gets them
// from /api/birthday, which checks the secret word first and never sends it out.
// They are deliberately NOT part of SiteContent, so nothing on lordbismark.me can show them by accident.

/** Where the birthday website lives (the "View" links in the dashboard): lordbismark.me/birthday, passed through
 *  from its own deployment (see integrations/dashboard-host.mjs). Change PUBLIC_BIRTHDAY_URL in Vercel to move it. */
export const BIRTHDAY_URL = ((import.meta.env.PUBLIC_BIRTHDAY_URL as string | undefined) || 'https://lordbismark.me/birthday').replace(/\/$/, '');

export interface BirthdayContent {
  month: string;
  day: string;
  photo: string;
  eyebrow: string;
  preTitle: string;
  nameFirst: string;
  nameAccent: string;
  lede: string;
  partyEyebrow: string;
  partyPreTitle: string;
  partyLede: string;
  gallery: { show: boolean; kicker: string; title: string; titleAccent: string; photos: { image: string; caption: string }[] };
  song: string;
  wishes: { enabled: boolean; kicker: string; title: string; titleAccent: string; intro: string; revealForDays: string; notify: boolean };
  passcode: { enabled: boolean; word: string };
  footer: string;
}

export const birthdayDefaults: BirthdayContent = {
  month: '1',
  day: '1',
  photo: '',
  eyebrow: "You're invited to celebrate",
  preTitle: 'The birthday of',
  nameFirst: 'Lord',
  nameAccent: 'Bismark',
  lede: "A new year and a new chapter arrive on the same day. Here's the countdown to the first of January.",
  partyEyebrow: 'Today is the day',
  partyPreTitle: 'Happy birthday,',
  partyLede: "Happy birthday and happy new year. Here's to the best chapter yet.",
  gallery: { show: true, kicker: 'Moments', title: 'A few', titleAccent: 'favourite frames', photos: [] },
  song: '',
  wishes: {
    enabled: true,
    kicker: 'Wishes',
    title: 'Leave a',
    titleAccent: 'birthday wish',
    intro: 'Write something kind. Every wish stays sealed until the big day.',
    revealForDays: '30',
    notify: true,
  },
  passcode: { enabled: false, word: '' },
  footer: 'Made with love for Lord Bismark',
};

/** Month (0–11) and day of the birthday, with safe fallbacks. */
export function birthdayDate(c: Pick<BirthdayContent, 'month' | 'day'>) {
  const m = Math.min(12, Math.max(1, parseInt(c.month, 10) || 1)) - 1;
  const d = Math.min(31, Math.max(1, parseInt(c.day, 10) || 1));
  return { month: m, day: d };
}

/** Whole days since the most recent birthday (0 on the day itself), in UTC. */
export function daysSinceBirthday(c: Pick<BirthdayContent, 'month' | 'day'>, now = new Date()) {
  const { month, day } = birthdayDate(c);
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  let last = Date.UTC(now.getUTCFullYear(), month, day);
  if (last > today) last = Date.UTC(now.getUTCFullYear() - 1, month, day);
  return Math.floor((today - last) / 864e5);
}
