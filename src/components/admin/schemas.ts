import { HOME_CARDS } from '../../lib/home-cards';
import type { Field } from './fields';
import { HOME_SECTIONS } from '../../content/defaults';

const link: Field[] = [
  { k: 'label', label: 'Text', type: 'text' },
  { k: 'href', label: 'Link (URL or /page)', type: 'url' },
];
const cta = (k: string, label: string): Field => ({ k, label, type: 'group', fields: link });
/** The same "Google & sharing" box on every page. */
const seoGroup = (page: string): Field => ({ k: 'seo', label: 'Google & sharing', type: 'group', fields: [
  { k: 'metaTitle', label: `Title in Google and browser tabs for ${page} (blank = automatic)`, type: 'text', help: 'About 50–60 characters.' },
  { k: 'ogImage', label: 'Image when this page is shared (1200×630)', type: 'image', help: 'Blank = a branded image is made automatically.' },
  { k: 'noindex', label: 'Hide this page from Google', type: 'bool' },
] });
const sectionHead: Field[] = [
  { k: 'kicker', label: 'Small label above', type: 'text' },
  { k: 'title', label: 'Heading', type: 'text' },
  { k: 'titleAccent', label: 'Heading (gold italic part)', type: 'text' },
  { k: 'linkLabel', label: 'Link text', type: 'text', help: 'Leave blank to hide the link.' },
  { k: 'linkHref', label: 'Link URL', type: 'url' },
];

export const siteSchema: Field[] = [
  { k: 'brand', label: 'Logo & favicon', type: 'group', flat: true, open: true, help: 'The logo is the badge and name in the top menu and footer. The favicon is the small icon in browser tabs and on phone home screens. Changes show on the site within a minute of publishing (browsers may keep the old tab icon a little longer).', fields: [
    { k: 'brandPreview', label: 'Preview', type: 'brandPreview' },
    { k: 'brandFirst', label: 'Logo text (first word)', type: 'text' },
    { k: 'brandSecond', label: 'Logo text (gold word)', type: 'text' },
    { k: 'brandMarkShow', label: 'Show the round logo badge', type: 'bool', help: 'The gold circle before your name, in the top menu and the footer.' },
    { k: 'brandMarkText', label: 'Logo badge symbol or letters', type: 'text', placeholder: '⬡', help: '1–2 characters, e.g. ⬡, ★, L or LB. Uses your gold colour.' },
    { k: 'brandMarkImage', label: 'Logo badge image (optional)', type: 'image', help: 'Your own logo in the circle instead of the symbol. A square PNG or SVG works best. Blank = symbol.' },
    { k: 'faviconMatchLogo', label: 'Favicon: same as the logo badge', type: 'bool', help: 'Uses the badge image, or the badge letters if they’re plain letters (symbols like ★ fall back to the favicon letters below).' },
    { k: 'iconText', label: 'Favicon letters', type: 'text', placeholder: 'LB', help: '1–3 letters on the tab and home-screen icon, in your gold and background colours.' },
    { k: 'faviconUrl', label: 'Favicon image (optional)', type: 'image', help: 'Your own square icon instead of the letters (PNG, at least 512×512). Blank = letters.' },
  ] },
  { k: 'avatarUrl', label: 'Profile picture', type: 'image', help: 'Used on the homepage and for social previews. Upload in Media, or paste an image URL.' },
  { k: 'defaultTitle', label: 'Site name (browser tab / social shares)', type: 'text' },
  { k: 'description', label: 'Default description (search results)', type: 'textarea', rows: 2 },
  { k: 'author', label: 'Author name', type: 'text' },
  { k: 'twitterHandle', label: 'X / Twitter handle', type: 'text', placeholder: '@onebismark_' },
  { k: 'nav', label: 'Top navigation', type: 'list', itemLabel: 'link', fields: link, help: 'The links in the menu at the top of every page.' },
  { k: 'socials', label: 'Social profiles', type: 'list', itemLabel: 'profile', fields: [
    { k: 'label', label: 'Name', type: 'text' },
    { k: 'href', label: 'URL', type: 'url' },
    { k: 'handle', label: 'Handle shown', type: 'text' },
  ] },
  { k: 'footerBrandFirst', label: 'Footer logo (first word)', type: 'text' },
  { k: 'footerBrandSecond', label: 'Footer logo (gold word)', type: 'text' },
  { k: 'footerBlurb', label: 'Footer description', type: 'textarea', rows: 2 },
  { k: 'footerNav', label: 'Footer links (one row; 6–8 look best)', type: 'list', itemLabel: 'link', titleKey: 'label', fields: link },
  { k: 'footerSmall', label: 'Small footer links (next to the copyright)', type: 'list', itemLabel: 'link', titleKey: 'label', fields: link },
  { k: 'copyrightStartYear', label: 'Copyright start year', type: 'text' },
  { k: 'copyright', label: 'Copyright text', type: 'text' },
  { k: 'seo', label: 'Icon, Google & search engines', type: 'group', flat: true, fields: [
    { k: 'jobTitle', label: 'Your job title (for Google)', type: 'text' },
    { k: 'organization', label: 'Company / organisation', type: 'text' },
    { k: 'locality', label: 'City', type: 'text' },
    { k: 'country', label: 'Country', type: 'text' },
    { k: 'knowsAbout', label: 'Topics you know about', type: 'strings', help: 'Helps Google connect you with these subjects.' },
    { k: 'locale', label: 'Language/region code', type: 'text', placeholder: 'en_GB' },
    { k: 'googleVerification', label: 'Google Search Console code', type: 'text', placeholder: 'Paste the code or the whole <meta …> tag', help: 'In Search Console choose "URL prefix" → "HTML tag", copy it here and save, then click Verify there.' },
    { k: 'googleVerifiedElsewhere', label: 'Google Search Console is already verified another way', type: 'bool', help: 'Turn on if you verified with DNS (for example Cloudflare\'s automatic setup) or Google Analytics. No code needed then.' },
    { k: 'bingVerification', label: 'Bing Webmaster code', type: 'text', placeholder: 'Paste the code or the whole <meta …> tag' },
    { k: 'bingVerifiedElsewhere', label: 'Bing Webmaster Tools is already verified another way', type: 'bool', help: 'Turn on if you imported the site from Google Search Console or verified with DNS.' },
  ] },
];

export const homeSchema: Field[] = [
  { k: 'seo', label: 'Sharing image & visibility', type: 'group', fields: [
    { k: 'ogImage', label: 'Image when the homepage is shared (1200×630)', type: 'image', help: 'Blank = a branded image is made automatically.' },
    { k: 'noindex', label: 'Hide the homepage from Google', type: 'bool' },
  ] },
  { k: 'eyebrow', label: 'Status badge', type: 'text', help: 'Small pill above your name. Blank hides it.' },
  { k: 'greeting', label: 'Greeting', type: 'text' },
  { k: 'name', label: 'Name (gold)', type: 'text' },
  { k: 'headline', label: 'Tagline', type: 'text' },
  { k: 'headlineAccent', label: 'Tagline (gold italic end)', type: 'text' },
  { k: 'intro', label: 'Intro paragraph', type: 'textarea', rows: 4 },
  cta('ctaPrimary', 'Main button'),
  cta('ctaSecondary', 'Second button'),
  { k: 'portraitName', label: 'Name under photo', type: 'text' },
  { k: 'portraitCaption', label: 'Caption under photo', type: 'text' },
  { k: 'portraitAlt', label: 'Photo description (for screen readers)', type: 'text' },
  { k: 'classicLayout', label: 'Use the classic homepage instead of “My space”', type: 'bool', help: 'Off = the personal homepage: your profile at the top, then cards for Now, studies, writing, projects, setup, photos and Markmix. On = the older big-intro layout with the sections below.' },
  { k: 'space', label: 'Homepage: My space', type: 'group', open: true, help: 'Your name, intro, roles, photo and social links come from the fields above and from Site settings. The Now, Setup and Projects cards reuse those sections.', fields: [
    { k: 'kicker', label: 'Small label above the cards', type: 'text', placeholder: 'My space' },
    { k: 'title', label: 'Heading', type: 'text' }, { k: 'titleAccent', label: 'Heading (gold italic end)', type: 'text' },
    { k: 'showHeading', label: 'Show the heading above the cards', type: 'bool' },
    { k: 'cards', label: 'Cards (switch on or off, and reorder)', type: 'sections', options: HOME_CARDS, help: 'Top to bottom. Fewer cards make the homepage quicker to read; switched-off cards keep their content below, ready to turn back on. Cards always fill their rows, so there are no gaps. A card with nothing in it (no posts yet, say) hides itself.' },
    { k: 'learning', label: 'Currently learning card', type: 'group', fields: [
      { k: 'title', label: 'Title', type: 'text', placeholder: 'Currently learning' },
      { k: 'items', label: 'Things you’re learning', type: 'list', itemLabel: 'topic', titleKey: 'name', fields: [
        { k: 'name', label: 'Topic', type: 'text' }, { k: 'note', label: 'Short note', type: 'text' },
        { k: 'progress', label: 'Progress (0–100, blank hides the bar)', type: 'text', placeholder: '50' },
      ] },
    ] },
    { k: 'github', label: 'GitHub card', type: 'group', help: 'Shows your most recently updated public repositories (forks and archived ones are skipped). Updates by itself.', fields: [
      { k: 'title', label: 'Title', type: 'text', placeholder: 'On GitHub' },
      { k: 'username', label: 'GitHub username', type: 'text', placeholder: 'onebismark' },
      { k: 'count', label: 'How many repositories', type: 'text', placeholder: '4' },
      { k: 'hide', label: 'Never show repositories mentioning', type: 'strings', help: 'One word per line, e.g. radio. Any repository with that word in its name or description is left out.' },
    ] },
    { k: 'studying', label: 'Studying card', type: 'group', fields: [
      { k: 'label', label: 'Small label', type: 'text' }, { k: 'value', label: 'Programme', type: 'text', placeholder: 'BSc Information Technology' },
      { k: 'detail', label: 'Detail', type: 'text', placeholder: 'KNUST · Level 100' },
    ] },
    { k: 'showClock', label: 'Show your local time under your photo', type: 'bool' },
    { k: 'showPlace', label: 'Show your location under your photo', type: 'bool' },
    { k: 'place', label: 'Location', type: 'text', placeholder: 'Kumasi, Ghana', help: 'Both on: “06:22 in Kumasi, Ghana”. Only location: “Kumasi, Ghana”. Only time: “06:22 local time”.' },
    { k: 'markmix', label: 'Markmix card', type: 'group', fields: [
      { k: 'title', label: 'Title', type: 'text' }, { k: 'text', label: 'Text', type: 'textarea', rows: 2 }, { k: 'href', label: 'Link', type: 'url' },
    ] },
    { k: 'signoff', label: 'Sign-off at the bottom', type: 'group', fields: [
      { k: 'title', label: 'Heading', type: 'text' }, { k: 'titleAccent', label: 'Heading (gold italic end)', type: 'text' },
      { k: 'text', label: 'Text', type: 'textarea', rows: 2 },
      cta('primary', 'Main button'), cta('secondary', 'Second button'),
    ] },
  ] },
  { k: 'blocks', label: 'Classic homepage sections (show, hide and reorder)', type: 'sections', options: HOME_SECTIONS, help: 'Only used with the classic homepage. The intro with your photo always comes first.' },
  { k: 'showFacts', label: 'Show the quick facts line under the intro', type: 'bool' },
  { k: 'facts', label: 'Quick facts (one small line under your intro)', type: 'list', itemLabel: 'fact', fields: [
    { k: 'label', label: 'Label', type: 'text' }, { k: 'value', label: 'Value', type: 'text' },
  ] },
  { k: 'doing', label: 'Section: What I do', type: 'group', fields: [...sectionHead, { k: 'items', label: 'Cards', type: 'list', itemLabel: 'card', fields: [
    { k: 'title', label: 'Title', type: 'text' }, { k: 'text', label: 'Text', type: 'textarea' },
  ] }] },
  { k: 'now', label: 'Section: Now', type: 'group', fields: [
    { k: 'kicker', label: 'Small label', type: 'text' },
    { k: 'summary', label: 'What you are doing now (one or two sentences)', type: 'textarea', rows: 2 },
    { k: 'linkLabel', label: 'Link text', type: 'text' }, { k: 'linkHref', label: 'Link', type: 'url' },
  ] },
  { k: 'work', label: 'Section: Selected work', type: 'group', fields: [...sectionHead, { k: 'items', label: 'Projects', type: 'list', itemLabel: 'project', fields: [
    { k: 'title', label: 'Title', type: 'text' }, { k: 'tag', label: 'Tag', type: 'text' },
    { k: 'text', label: 'Description (one sentence)', type: 'textarea' },
    { k: 'image', label: 'Picture (16:10 works best)', type: 'image' }, { k: 'imageAlt', label: 'Picture description', type: 'text' },
    { k: 'href', label: 'Link', type: 'url' },
  ] }] },
  { k: 'toolsSection', label: 'Section: Free tools', type: 'group', help: 'Tool names and descriptions come from the Tools section of the dashboard.', fields: [...sectionHead,
    { k: 'featured', label: 'Tools to feature (their links, from the list below)', type: 'strings', help: 'Up to 3 look best. Blank = the first 3 tools.' }] },
  { k: 'uses', label: 'Section: Setup', type: 'group', fields: [...sectionHead, { k: 'items', label: 'Rows', type: 'list', itemLabel: 'row', fields: [
    { k: 'label', label: 'Label', type: 'text' }, { k: 'value', label: 'Value', type: 'text' },
  ] }] },
  { k: 'cta', label: 'Section: Contact box', type: 'group', fields: [
    { k: 'kicker', label: 'Small label', type: 'text' },
    { k: 'title', label: 'Heading', type: 'text' },
    { k: 'titleAccent', label: 'Heading (gold italic end)', type: 'text' },
    { k: 'text', label: 'Text', type: 'textarea' },
    cta('primary', 'Main button'),
    cta('secondary', 'Second button'),
  ] },
  { k: 'metaTitle', label: 'Browser tab title', type: 'text' },
  { k: 'metaDescription', label: 'Search result description', type: 'textarea', rows: 2 },
];

export const toolsSchema: Field[] = [
  { k: 'title', label: 'Page heading', type: 'text' },
  { k: 'titleAccent', label: 'Heading (gold italic part)', type: 'text' },
  { k: 'intro', label: 'Intro', type: 'textarea' },
  { k: 'items', label: 'Tools shown on the homepage (they all live on the Markmix Digital site)', type: 'list', itemLabel: 'tool', titleKey: 'name', fields: [
    { k: 'name', label: 'Name', type: 'text' }, { k: 'href', label: 'Link', type: 'url' }, { k: 'text', label: 'Short description', type: 'textarea', rows: 2 },
  ] },
  { k: 'metaDescription', label: 'Search result description', type: 'textarea', rows: 2 },
];

export const blogSchema: Field[] = [
  seoGroup('the blog'),
  { k: 'kicker', label: 'Small label', type: 'text' },
  { k: 'title', label: 'Heading', type: 'text' },
  { k: 'titleAccent', label: 'Heading (gold italic end)', type: 'text' },
  { k: 'intro', label: 'Intro', type: 'textarea' },
  { k: 'guestCtaLabel', label: 'Guest-post button text', type: 'text', help: 'Blank hides the button.' },
  { k: 'metaDescription', label: 'Search result description', type: 'textarea', rows: 2 },
];

export const projectsPageSchema: Field[] = [
  seoGroup('the projects page'),
  { k: 'tag', label: 'Small label', type: 'text' },
  { k: 'title', label: 'Heading', type: 'text' },
  { k: 'titleAccent', label: 'Heading (gold part)', type: 'text' },
  { k: 'subtitle', label: 'Subtitle', type: 'textarea', rows: 2 },
  { k: 'metaDescription', label: 'Search result description', type: 'textarea', rows: 2 },
];

const colors: Field[] = [
  { k: 'bg', label: 'Background', type: 'color' },
  { k: 'surface', label: 'Cards / panels', type: 'color' },
  { k: 'text', label: 'Text', type: 'color' },
  { k: 'muted', label: 'Secondary text', type: 'color' },
  { k: 'accent', label: 'Accent (gold)', type: 'color' },
];
export const themeSchema: Field[] = [
  { k: 'dark', label: 'Dark mode (default)', type: 'group', open: true, fields: colors, help: 'Built-in: background #09090e, cards #0f0f17, text #edeae2, secondary #9d99ab, accent #cfaa5a.' },
  { k: 'light', label: 'Light mode', type: 'group', open: true, fields: colors, help: 'Built-in: background #f5f3ee, cards #ffffff, text #1c1a16, secondary #5c5348, accent #7a5414.' },
];

export const emailsSchema: Field[] = [
  { k: 'contactAutoReply', label: 'Send an automatic reply to contact-form messages', type: 'bool' },
  { k: 'contactSubject', label: 'Contact reply: subject', type: 'text' },
  { k: 'contactBody', label: 'Contact reply: message', type: 'textarea', rows: 6, help: 'You can use {name}, {message} and {topic}.' },
  { k: 'guestAutoReply', label: 'Send an automatic reply to guest-post submissions', type: 'bool' },
  { k: 'guestSubject', label: 'Guest reply: subject', type: 'text', help: 'You can use {name} and {title}.' },
  { k: 'guestBody', label: 'Guest reply: message', type: 'textarea', rows: 5, help: 'You can use {name} and {title}.' },
  { k: 'signature', label: 'Email signature (added to every email)', type: 'textarea', rows: 3 },
  { k: 'newsletterSignupTitle', label: 'Newsletter signup box: heading', type: 'text' },
  { k: 'newsletterSignupText', label: 'Newsletter signup box: text', type: 'textarea', rows: 2 },
];

export const notFoundSchema: Field[] = [
  { k: 'kicker', label: 'Small label', type: 'text' },
  { k: 'title', label: 'Heading', type: 'text' },
  { k: 'text', label: 'Text', type: 'textarea', rows: 2 },
  cta('primary', 'Main button'),
  cta('secondary', 'Second button'),
];

export const photographySchema: Field[] = [
  seoGroup('the photography page'),
  { k: 'kicker', label: 'Small label', type: 'text' },
  { k: 'title', label: 'Heading', type: 'text' },
  { k: 'titleAccent', label: 'Heading (gold italic end)', type: 'text' },
  { k: 'intro', label: 'Intro', type: 'textarea', rows: 2 },
  { k: 'metaDescription', label: 'Search result description', type: 'textarea', rows: 2 },
];

/** The birthday website (ctrl.lordbismark.me/birthday). Saved privately: see src/content/birthday.ts. */
export const birthdaySchema: Field[] = [
  { k: 'when', label: 'The date', type: 'group', flat: true, open: true, fields: [
    { k: 'month', label: 'Month (1–12)', type: 'text', placeholder: '1', help: 'No year anywhere: the countdown always runs to the next one.' },
    { k: 'day', label: 'Day of the month', type: 'text', placeholder: '1' },
  ] },
  { k: 'top', label: 'Photo & heading', type: 'group', flat: true, open: true, fields: [
    { k: 'photo', label: 'Main photo', type: 'image', help: 'A portrait (taller than wide) looks best in the arched frame. Blank = the photo saved in the birthday repo.' },
    { k: 'eyebrow', label: 'Small label above the name', type: 'text', help: 'Changes by itself near the day ("One week to go", "Tomorrow!").' },
    { k: 'preTitle', label: 'Line above the name', type: 'text' },
    { k: 'nameFirst', label: 'Name (first word)', type: 'text' },
    { k: 'nameAccent', label: 'Name (gold italic word)', type: 'text' },
    { k: 'lede', label: 'Paragraph under the name', type: 'textarea', rows: 3 },
  ] },
  { k: 'party', label: 'On the day', type: 'group', flat: true, help: 'Replaces the countdown on the birthday itself, with confetti.', fields: [
    { k: 'partyEyebrow', label: 'Small label', type: 'text' },
    { k: 'partyPreTitle', label: 'Line above the name', type: 'text' },
    { k: 'partyLede', label: 'Paragraph', type: 'textarea', rows: 3 },
    { k: 'song', label: 'Birthday song (MP3)', type: 'audio', help: 'A "Play the song" button appears on the day only, and the song never plays by itself. Upload it in Choose… (up to 10 MB). Use music you have the rights to share. Blank = no button.' },
  ] },
  { k: 'gallery', label: 'Photo gallery', type: 'group', fields: [
    { k: 'show', label: 'Show the gallery', type: 'bool' },
    { k: 'kicker', label: 'Small label', type: 'text' },
    { k: 'title', label: 'Heading', type: 'text' },
    { k: 'titleAccent', label: 'Heading (gold italic part)', type: 'text' },
    { k: 'photos', label: 'Photos', type: 'list', itemLabel: 'photo', titleKey: 'caption', help: 'Visitors can tap a photo to see it full size. Six look best.', fields: [
      { k: 'image', label: 'Photo', type: 'image' },
      { k: 'caption', label: 'Caption (optional)', type: 'text' },
    ] },
  ] },
  { k: 'wishes', label: 'Wishes wall', type: 'group', fields: [
    { k: 'enabled', label: 'Let visitors leave wishes', type: 'bool' },
    { k: 'kicker', label: 'Small label', type: 'text' },
    { k: 'title', label: 'Heading', type: 'text' },
    { k: 'titleAccent', label: 'Heading (gold italic part)', type: 'text' },
    { k: 'intro', label: 'Text under the heading', type: 'textarea', rows: 2 },
    { k: 'revealForDays', label: 'Show approved wishes for this many days from the birthday', type: 'text', placeholder: '30', help: 'Before the day, wishes stay sealed.' },
    { k: 'notify', label: 'Email me when someone leaves a wish', type: 'bool' },
  ] },
  { k: 'passcode', label: 'Secret word', type: 'group', help: 'Visitors type it once to open the site. Capital letters don’t matter. It stays private: only you can see it here.', fields: [
    { k: 'enabled', label: 'Ask for a secret word', type: 'bool' },
    { k: 'word', label: 'The secret word', type: 'text', placeholder: 'e.g. january' },
  ] },
  { k: 'footer', label: 'Footer text', type: 'text' },
];

const cvEntry: Field[] = [
  { k: 'title', label: 'Title (job, course or skill group)', type: 'text', placeholder: 'Founder & Tech Lead' },
  { k: 'org', label: 'Organisation / school', type: 'text' },
  { k: 'place', label: 'Place', type: 'text', placeholder: 'Kumasi, Ghana' },
  { k: 'dates', label: 'Dates', type: 'text', placeholder: 'Sep 2025 – Present' },
  { k: 'text', label: 'Short text (optional)', type: 'textarea', rows: 2, help: 'A sentence or a comma-separated list, e.g. for skills.' },
  { k: 'bullets', label: 'Bullet points', type: 'strings', help: 'One achievement or duty per line.' },
];

const cvVersion = (path: string): Field[] => [
  { k: 'label', label: 'Name (on the tab and download button)', type: 'text' },
  { k: 'headline', label: 'Headline under your name', type: 'text' },
  { k: 'about', label: 'About me', type: 'textarea', rows: 6, help: 'Leave an empty line between paragraphs.' },
  { k: 'sections', label: 'Sections', type: 'list', itemLabel: 'section', titleKey: 'title', help: 'Education, experience, skills… Add, remove or reorder whole sections, and the entries inside each.', fields: [
    { k: 'title', label: 'Section heading', type: 'text', placeholder: 'Education' },
    { k: 'columns', label: 'Show entries in two columns (good for skills)', type: 'bool' },
    { k: 'entries', label: 'Entries', type: 'list', itemLabel: 'entry', titleKey: 'title', fields: cvEntry },
  ] },
  { k: 'pdfUrl', label: 'Your own PDF instead (optional)', type: 'url', help: `Blank = the PDF at ${path}.pdf is made automatically from this text, always up to date. Or upload a PDF in Media and paste its link.` },
];

export const cvSchema: Field[] = [
  { k: 'which', label: 'Which CVs to show', type: 'group', flat: true, open: true, help: 'You have three CVs. Turn on one, two or all three. With more than one on, visitors switch between them with tabs at the top. Download buttons can be on even for a CV whose page is off.', fields: [
    { k: 'grid', label: 'Show', type: 'toggleGrid', cols: [{ k: 'show', label: 'Page' }, { k: 'download', label: 'Download button' }], rows: [
      { label: 'General CV', key: '', hint: '/cv' },
      { label: 'Academic CV', key: 'academic', hint: '/cv/academic' },
      { label: 'Work CV', key: 'work', hint: '/cv/work' },
    ] },
    { k: 'enabled', label: 'CV pages are on', type: 'bool', help: 'Off hides every CV page and PDF.' },
    { k: 'linkOnHome', label: 'Show a “CV” button at the top of the homepage', type: 'bool' },
  ] },
  { k: 'details', label: 'Your details (shared by all three)', type: 'group', flat: true, fields: [
    { k: 'name', label: 'Name', type: 'text' },
    { k: 'location', label: 'Location', type: 'text' },
    { k: 'email', label: 'Email', type: 'text' },
    { k: 'showEmail', label: 'Show the email on the pages and PDFs', type: 'bool' },
    { k: 'phone', label: 'Phone (optional)', type: 'text', help: 'Blank = not shown.' },
    { k: 'links', label: 'Links', type: 'list', itemLabel: 'link', titleKey: 'label', fields: [
      { k: 'label', label: 'Text shown', type: 'text', placeholder: 'github.com/onebismark' },
      { k: 'href', label: 'URL', type: 'url' },
    ] },
    { k: 'updated', label: '“Last updated” text', type: 'text', placeholder: 'December 2026', help: 'Blank hides it.' },
  ] },
  { k: 'general', label: 'General CV (/cv)', type: 'group', flat: true, fields: cvVersion('/cv') },
  { k: 'academic', label: 'Academic CV (/cv/academic): for university, scholarships, research', type: 'group', fields: cvVersion('/cv/academic') },
  { k: 'work', label: 'Work CV (/cv/work): for jobs and internships', type: 'group', fields: cvVersion('/cv/work') },
  { k: 'metaDescription', label: 'Description for Google', type: 'textarea', rows: 2 },
  seoGroup('the CV pages'),
];

export const tilSchema: Field[] = [
  { k: 'entries', label: 'Notes (newest first)', type: 'list', itemLabel: 'note', titleKey: 'title', addToTop: true,
    newItem: () => ({ date: new Date().toISOString().slice(0, 10) }),
    help: 'Tap “+ Add note”, fill it in, then Save. New notes go to the top with today’s date.', fields: [
    { k: 'title', label: 'What you learned (short)', type: 'text', placeholder: 'Postgres row-level security' },
    { k: 'date', label: 'Date (YYYY-MM-DD)', type: 'text', placeholder: '2026-12-09', help: 'Filled in with today’s date for new notes.' },
    { k: 'text', label: 'Note', type: 'textarea', rows: 4, help: 'A few lines. **bold**, `code` and [links](https://…) work.' },
    { k: 'tags', label: 'Tags', type: 'strings', help: 'e.g. CSS, Databases, KNUST. Visitors can filter by tag.' },
    { k: 'link', label: 'Source / read more (optional)', type: 'url' },
  ] },
  { k: 'show', label: 'Show the learning log at /til', type: 'bool' },
  { k: 'showOnHome', label: 'Show the newest note on the homepage (in “Currently learning”)', type: 'bool' },
  { k: 'head', label: 'Page heading', type: 'group', fields: [
    { k: 'kicker', label: 'Small label above', type: 'text' },
    { k: 'title', label: 'Heading', type: 'text' },
    { k: 'titleAccent', label: 'Heading (gold italic part)', type: 'text' },
    { k: 'intro', label: 'Intro', type: 'textarea', rows: 2 },
  ], flat: true },
  { k: 'metaDescription', label: 'Description for Google', type: 'textarea', rows: 2 },
  seoGroup('the learning log'),
];

const NETWORKS: [string, string][] = [
  ['whatsapp', 'WhatsApp'], ['blacksky', 'Blacksky'], ['bluesky', 'Bluesky'], ['github', 'GitHub'], ['linkedin', 'LinkedIn'],
  ['youtube', 'YouTube'], ['instagram', 'Instagram'], ['tiktok', 'TikTok'], ['x', 'X (Twitter)'], ['threads', 'Threads'],
  ['facebook', 'Facebook'], ['snapchat', 'Snapchat'], ['telegram', 'Telegram'], ['email', 'Email'], ['discord', 'Discord'],
  ['spotify', 'Spotify'], ['reddit', 'Reddit'], ['pinterest', 'Pinterest'], ['twitch', 'Twitch'], ['medium', 'Medium'],
  ['behance', 'Behance'], ['dribbble', 'Dribbble'], ['mastodon', 'Mastodon'], ['globe', 'Other website'],
];
export const linksSchema: Field[] = [
  { k: 'show', label: 'Show the links page at /links', type: 'bool' },
  { k: 'profile', label: 'Top of the page', type: 'group', flat: true, open: true, help: 'Your photo comes from Site → Profile picture.', fields: [
    { k: 'name', label: 'Name', type: 'text' },
    { k: 'bio', label: 'Short bio', type: 'textarea', rows: 2, help: 'One or two sentences.' },
    { k: 'location', label: 'Place (optional)', type: 'text', placeholder: 'Kumasi, Ghana' },
  ] },
  { k: 'socials', label: 'Social icons (row under your name)', type: 'list', itemLabel: 'account', titleKey: 'network',
    help: 'In the order shown. Use the full address, e.g. https://www.instagram.com/onebismark_ or mailto:hello@lordbismark.me.', fields: [
    { k: 'network', label: 'Network', type: 'select', options: NETWORKS },
    { k: 'url', label: 'Address', type: 'url' },
  ] },
  { k: 'items', label: 'Buttons', type: 'list', itemLabel: 'button', titleKey: 'title',
    newItem: () => ({ type: 'link', icon: 'auto' }),
    help: 'The big buttons, top to bottom. A "Section heading" splits them into groups. A "YouTube video" shows the video picture.', fields: [
    { k: 'type', label: 'Kind', type: 'select', options: [['link', 'Button'], ['header', 'Section heading'], ['video', 'YouTube video']] },
    { k: 'title', label: 'Text', type: 'text' },
    { k: 'url', label: 'Link (https://… or /page)', type: 'url', help: 'Not needed for a section heading.' },
    { k: 'note', label: 'Small line under the text (optional)', type: 'text' },
    { k: 'icon', label: 'Icon', type: 'select', options: [['auto', 'Automatic (from the link)'], ['markmix', 'Markmix Digital logo'], ...NETWORKS, ['grid', 'Projects'], ['pen', 'Writing'], ['doc', 'Document'], ['chat', 'Chat'], ['camera', 'Photos'], ['shield', 'Security'], ['link', 'Link'], ['none', 'No icon']] },
    { k: 'highlight', label: 'Make it stand out', type: 'bool' },
    { k: 'start', label: 'Show from (YYYY-MM-DD, optional)', type: 'text', placeholder: '2026-12-24' },
    { k: 'end', label: 'Show until (YYYY-MM-DD, optional)', type: 'text', placeholder: '2027-01-02', help: 'For offers and events: it hides itself after this day.' },
    { k: 'hidden', label: 'Hide for now', type: 'bool' },
  ] },
  { k: 'updates', label: 'Updates (short posts)', type: 'list', itemLabel: 'update', titleKey: 'title', addToTop: true,
    newItem: () => ({ date: new Date().toISOString().slice(0, 10) }),
    help: 'Quick news for visitors: a launch, an event, an offer. Newest first. For long writing, use the blog.', fields: [
    { k: 'title', label: 'Title', type: 'text' },
    { k: 'date', label: 'Date (YYYY-MM-DD)', type: 'text' },
    { k: 'text', label: 'Text', type: 'textarea', rows: 3 },
    { k: 'image', label: 'Picture (optional)', type: 'image' },
    { k: 'url', label: 'Link (optional)', type: 'url' },
  ] },
  { k: 'extras', label: 'More on the page', type: 'group', flat: true, fields: [
    { k: 'showPosts', label: 'Show your latest blog posts', type: 'bool' },
    { k: 'postsCount', label: 'How many posts (1–6)', type: 'text', placeholder: '3' },
    { k: 'showNewsletter', label: 'Show the email sign-up', type: 'bool', help: 'Sign-ups appear in Subscribers. Each person confirms by email first.' },
    { k: 'newsletterTitle', label: 'Sign-up heading (blank = the one in Emails)', type: 'text' },
    { k: 'newsletterText', label: 'Sign-up text (blank = the one in Emails)', type: 'text' },
    { k: 'showShare', label: 'Show Share, Copy link and QR code', type: 'bool' },
  { k: 'look', label: 'Look of the page', type: 'group', flat: true, open: true, help: 'Change these any time; they only affect lordbismark.me/links.', fields: [
    { k: 'showMenu', label: 'Show the site menu bar at the top', type: 'bool' },
    { k: 'showSiteFooter', label: 'Show the big site footer at the bottom', type: 'bool', help: 'The same footer as the rest of the site (menu, social links, Privacy, Terms).' },
    { k: 'showSmallFooter', label: 'Show the small one-line footer', type: 'bool' },
    { k: 'smallFooterText', label: 'Small footer text', type: 'text', placeholder: 'lordbismark.me · © 2026 Lord Bismark', help: 'Blank = a link to lordbismark.me and © year with your name.' },
    { k: 'spacing', label: 'Space between buttons', type: 'select', options: [['roomy', 'Roomy (more space)'], ['compact', 'Compact (tighter)']] },
    { k: 'iconStyle', label: 'Social icons', type: 'select', options: [['circles', 'In circles'], ['plain', 'Plain icons']] },
  ] },
  ] },
  { k: 'metaDescription', label: 'Description for Google', type: 'textarea', rows: 2 },
  seoGroup('the links page'),
];
