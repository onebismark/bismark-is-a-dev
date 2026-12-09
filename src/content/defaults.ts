// Default content for the whole site. Everything here can be changed in the
// dashboard (/dashboard); edits are stored in the database and override these values.
import { markmix } from '../lib/markmix';

export interface Link { label: string; href: string }
/** Each page's own Google & sharing settings. Blank = automatic. */
export interface PageSeo { metaTitle: string; ogImage: string; noindex: boolean }
const seo = (): PageSeo => ({ metaTitle: '', ogImage: '', noindex: false });
export interface Cta { label: string; href: string }
export interface SectionHead { kicker: string; title: string; titleAccent: string; linkLabel: string; linkHref: string }
export interface ThemeColors { bg: string; surface: string; text: string; muted: string; accent: string }

export interface SiteSettings {
  brandFirst: string;
  brandSecond: string;
  /** The round badge before the logo text: a symbol/letters, or an uploaded image. */
  brandMarkShow: boolean;
  brandMarkText: string;
  brandMarkImage: string;
  defaultTitle: string;
  description: string;
  author: string;
  twitterHandle: string;
  avatarUrl: string; // blank = built-in profile picture
  footerBrandFirst: string;
  footerBrandSecond: string;
  footerBlurb: string;
  copyright: string;
  copyrightStartYear: string;
  nav: Link[];
  footerColumns: { title: string; links: Link[] }[];
  /** Main footer links (one tidy row). */
  footerNav: Link[];
  /** Small links next to the copyright line. */
  footerSmall: Link[];
  socials: { label: string; href: string; handle: string }[];
  /** Letters drawn on the favicon / app icon (1–3 characters). */
  iconText: string;
  /** Optional uploaded icon image (square PNG, 512×512 or larger). Blank = letters above. */
  faviconUrl: string;
  /** Make the favicon match the logo badge (its image, or its letters when they're plain letters). */
  faviconMatchLogo: boolean;
  /** Who you are, for Google (structured data). */
  jobTitle: string;
  organization: string;
  locality: string;
  country: string;
  knowsAbout: string[];
  locale: string;
  googleVerification: string;
  bingVerification: string;
}

export interface HomeContent {
  seo: PageSeo;
  metaTitle: string;
  metaDescription: string;
  eyebrow: string;
  greeting: string;
  name: string;
  headline: string;
  headlineAccent: string;
  intro: string;
  roles: string[];
  highlightChip: string;
  ctaPrimary: Cta;
  ctaSecondary: Cta;
  portraitName: string;
  portraitCaption: string;
  portraitAlt: string;
  facts: { label: string; value: string }[];
  doing: SectionHead & { items: { title: string; text: string }[] };
  now: SectionHead & { summary: string; items: { title: string; text: string }[] };
  work: SectionHead & { items: { title: string; tag: string; text: string; tech: string[]; href: string; image: string; imageAlt: string }[] };
  toolsSection: SectionHead & { featured: string[] };
  uses: SectionHead & { items: { label: string; value: string }[] };
  cta: { kicker: string; title: string; titleAccent: string; text: string; primary: Cta; secondary: Cta };
  showSections: { facts: boolean; doing: boolean; now: boolean; work: boolean; tools: boolean; uses: boolean; cta: boolean };
  /** Homepage sections below the intro, in order, each shown or hidden. (Older saved order.) */
  layout: { id: HomeSectionId; show: boolean }[];
  /** Homepage sections below the intro, in order, each shown or hidden. */
  blocks: { id: HomeSectionId; show: boolean }[];
  /** Show the small line of quick facts under the intro. */
  showFacts: boolean;
  /** Use the older layout (big intro + sections) instead of the "personal space" homepage. */
  classicLayout: boolean;
  /** The "personal space" homepage: a profile intro and a grid of cards about you. */
  space: {
    kicker: string; title: string; titleAccent: string;
    studying: { label: string; value: string; detail: string };
    showClock: boolean; showPlace: boolean; place: string;
    show: { now: boolean; study: boolean; writing: boolean; projects: boolean; setup: boolean; photos: boolean; markmix: boolean; learning: boolean; github: boolean };
    /** Things you're learning now; progress is 0–100 (blank hides the bar). */
    learning: { title: string; items: { name: string; note: string; progress: string }[] };
    /** Your latest public GitHub repositories, fetched automatically. */
    github: { title: string; username: string; count: string };
    markmix: { title: string; text: string; href: string };
    signoff: { title: string; titleAccent: string; text: string; primary: Cta; secondary: Cta };
  };
}

export type HomeSectionId = 'work' | 'tools' | 'now' | 'doing' | 'uses' | 'cta';
export const HOME_SECTIONS: Record<HomeSectionId, string> = {
  work: 'Selected work (with pictures)',
  tools: 'Free tools (featured)',
  now: 'Now (one line)',
  doing: 'What I do',
  uses: 'Setup / what I use',
  cta: 'Contact box',
};

export interface ToolsContent {
  title: string;
  titleAccent: string;
  intro: string;
  metaDescription: string;
  items: { name: string; href: string; text: string }[];
}

export interface BlogContent { seo: PageSeo; kicker: string; title: string; titleAccent: string; intro: string; guestCtaLabel: string; metaDescription: string }
export interface ProjectsPageContent { seo: PageSeo; tag: string; title: string; titleAccent: string; subtitle: string; metaDescription: string }
export interface ThemeContent { dark: ThemeColors; light: ThemeColors }

export interface EmailsContent {
  contactAutoReply: boolean;
  contactSubject: string;
  contactBody: string;
  guestAutoReply: boolean;
  guestSubject: string;
  guestBody: string;
  signature: string;
  newsletterSignupTitle: string;
  newsletterSignupText: string;
}
export interface PhotographyContent { seo: PageSeo; kicker: string; title: string; titleAccent: string; intro: string; metaDescription: string }
export interface NotFoundContent { kicker: string; title: string; text: string; primary: Cta; secondary: Cta }

export interface SiteContent {
  site: SiteSettings;
  theme: ThemeContent;
  home: HomeContent;
  tools: ToolsContent;
  blog: BlogContent;
  projects_page: ProjectsPageContent;
  emails: EmailsContent;
  notfound: NotFoundContent;
  photography: PhotographyContent;
}

const head = (kicker: string, title: string, titleAccent: string, linkLabel = '', linkHref = ''): SectionHead => ({ kicker, title, titleAccent, linkLabel, linkHref });

export const defaults: SiteContent = {
  site: {
    brandFirst: 'Lord',
    brandSecond: 'Bismark',
    brandMarkShow: true,
    brandMarkText: '⬡',
    brandMarkImage: '',
    defaultTitle: 'Lord Bismark',
    description: 'Bismark Agyapong (Lord Bismark) — web developer, photographer, IT student at KNUST and founder of Markmix Digital.',
    author: 'Bismark Agyapong (Lord Bismark)',
    twitterHandle: '@onebismark_',
    avatarUrl: '',
    footerBrandFirst: 'Lord',
    footerBrandSecond: 'Bismark',
    footerBlurb: 'Web developer and photographer in Kumasi, Ghana. Founder of Markmix Digital.',
    copyright: 'Bismark Agyapong. All rights reserved.',
    copyrightStartYear: '2023',
    nav: [
      { label: 'About', href: '/about' },
      { label: 'Projects', href: '/projects' },
      { label: 'Photography', href: '/photography' },
      { label: 'Blog', href: '/blog' },
      { label: 'Now', href: '/now' },
      { label: 'Contact', href: '/contact' },
    ],
    footerColumns: [
      { title: 'Me', links: [{ label: 'About', href: '/about' }, { label: 'Now', href: '/now' }, { label: 'Uses', href: '/uses' }, { label: 'Colophon', href: '/colophon' }, { label: 'Blog', href: '/blog' }] },
      { title: 'Markmix Digital', links: [{ label: 'The company', href: markmix('/') }, { label: 'Services', href: markmix('/services') }, { label: 'Free tools', href: markmix('/tools') }, { label: 'MXPass', href: markmix('/tools/mxpass') }, { label: 'Resources', href: '/resources' }] },
      { title: 'Connect', links: [{ label: 'Contact', href: '/contact' }, { label: 'Hire Markmix Digital', href: markmix('/contact') }, { label: 'Write a guest post', href: '/guest' }, { label: 'FAQ', href: '/faq' }, { label: 'GitHub', href: 'https://github.com/onebismark' }] },
      { title: 'Site', links: [{ label: 'Sitemap', href: '/sitemap' }, { label: 'Privacy', href: '/privacy' }, { label: 'Terms', href: '/terms' }] },
    ],
    footerNav: [
      { label: 'About', href: '/about' },
      { label: 'Projects', href: '/projects' },
      { label: 'MXPass', href: markmix('/tools/mxpass') },
      { label: 'Photography', href: '/photography' },
      { label: 'Blog', href: '/blog' },
      { label: 'Now', href: '/now' },
      { label: 'Uses', href: '/uses' },
      { label: 'Contact', href: '/contact' },
    ],
    footerSmall: [
      { label: 'Privacy', href: '/privacy' },
      { label: 'Terms', href: '/terms' },
      { label: 'Sitemap', href: '/sitemap' },
    ],
    socials: [
      { label: 'GitHub', href: 'https://github.com/onebismark', handle: 'onebismark' },
      { label: 'X', href: 'https://x.com/onebismark_', handle: '@onebismark_' },
      { label: 'LinkedIn', href: 'https://www.linkedin.com/in/bismark-agyapong', handle: 'bismark-agyapong' },
      { label: 'All links', href: 'https://lordbismark.bio.link', handle: 'bio.link' },
    ],
    iconText: 'LB',
    faviconUrl: '',
    faviconMatchLogo: false,
    jobTitle: 'Web Developer & Photographer',
    organization: 'Markmix Digital',
    locality: 'Kumasi',
    country: 'Ghana',
    knowsAbout: ['Web development', 'Web performance', 'Photography', 'Visual design', 'JavaScript'],
    locale: 'en_GB',
    googleVerification: '',
    bingVerification: '',
  },

  // Blank = use the built-in colour.
  theme: {
    dark: { bg: '', surface: '', text: '', muted: '', accent: '' },
    light: { bg: '', surface: '', text: '', muted: '', accent: '' },
  },

  home: {
    seo: seo(),
    metaTitle: 'Lord Bismark — Web Developer & Photographer, Ghana',
    metaDescription: 'Bismark Agyapong (Lord Bismark): web developer, photographer and IT student at KNUST in Kumasi, Ghana, and founder of Markmix Digital.',
    eyebrow: 'Open to collaborations · Kumasi, Ghana',
    greeting: "Hi, I'm",
    name: 'Lord Bismark',
    headline: 'I build fast web tools and',
    headlineAccent: 'clean visual work.',
    intro: 'I study Information Technology at KNUST and run Markmix Digital, a small studio for responsive web apps, private browser tools and photography.',
    roles: ['Web Developer', 'Photographer', 'IT Student'],
    highlightChip: 'Founder, Markmix Digital',
    ctaPrimary: { label: 'Get in touch', href: '/contact' },
    ctaSecondary: { label: 'See my work', href: '/projects' },
    portraitName: 'Bismark Agyapong',
    portraitCaption: '@onebismark · KNUST',
    portraitAlt: 'Portrait of Bismark Agyapong (Lord Bismark)',
    facts: [
      { label: 'Based in', value: 'Kumasi, Ghana' },
      { label: 'Studying', value: 'BSc IT, KNUST' },
      { label: 'Studio', value: 'Markmix Digital · since 2023' },
      { label: 'Values', value: 'Clarity · Autonomy · Deliberate craft' },
    ],
    doing: {
      ...head('What I do', 'Practical builds,', 'made with care.', 'Markmix Digital services →', markmix('/services')),
      items: [
        { title: 'Web development', text: 'Responsive sites and interfaces with HTML, CSS and JavaScript, delivered fast and static-first.' },
        { title: 'Browser utilities', text: 'Client-side tools such as generators, calculators and converters that run entirely on your device.' },
        { title: 'Photography & design', text: 'Portraits, monochrome work, flyers and photo edits with clear visual hierarchy.' },
        { title: 'Systems & security', text: 'Linux workflows, open-source software, backend systems and a growing focus on cybersecurity.' },
      ],
    },
    now: {
      ...head('Now', "What I'm focused on", 'right now.', 'More on /now →', '/now'),
      summary: 'Level 100 BSc IT at KNUST, growing Markmix Digital, and refining my Linux and security workflow.',
      items: [
        { title: 'University & code', text: 'Level 100 BSc Information Technology at KNUST, alongside responsive web development and browser utilities.' },
        { title: 'Markmix Digital', text: 'Running the studio since 2023: clean web tools, visual designs and monochrome/portrait photography.' },
        { title: 'Systems & craft', text: 'Refining Linux and desktop workflows, prompt engineering, and structured daily notes in a physical journal.' },
      ],
    },
    work: {
      ...head('Selected work', "Things I've", 'shipped.', 'All projects →', '/projects'),
      items: [
        { title: 'Private browser tools', tag: 'Markmix Digital', text: 'Password manager, QR codes, ZIP and file conversion. Everything runs on your device.', tech: ['HTML5', 'CSS3', 'JavaScript'], href: markmix('/tools'), image: '/images/work-tools.webp', imageAlt: 'The Markmix Digital tools page in dark mode' },
        { title: 'Fast, responsive websites', tag: 'Web', text: 'Clean pages that load instantly, work on every screen and are easy to edit.', tech: ['Astro', 'CSS', 'Vercel'], href: '/projects', image: '/images/work-web.webp', imageAlt: 'The About page of lordbismark.me in light mode' },
        { title: 'Portraits & monochrome', tag: 'Photography', text: 'Portrait edits, film-grain monochrome, flyers and print-ready layouts.', tech: ['Photoshop', 'Portraits', 'Print'], href: '/photography', image: '/images/work-visuals.webp', imageAlt: 'Black-and-white photo of a man reading a newspaper' },
      ],
    },
    toolsSection: { ...head('Free tools', 'Private tools that run', 'in your browser.', 'All tools at Markmix Digital →', markmix('/tools')), featured: [markmix('/tools/mxpass'), markmix('/tools/qr-code-generator'), markmix('/tools/file-converter')] },
    uses: {
      ...head('Setup', 'What I', 'use.', 'Full setup →', '/uses'),
      items: [
        { label: 'Laptops', value: 'ThinkPad T480 & Lenovo Chromebook' },
        { label: 'Phones', value: 'Galaxy A56 & iPhone X' },
        { label: 'OS', value: 'endeavourOS, ChromeOS & Windows 11' },
        { label: 'Stack', value: 'HTML, CSS, JavaScript & Python' },
        { label: 'Design', value: 'Photoshop & PixelLab' },
        { label: 'Security', value: 'KeePass & Strongbox' },
      ],
    },
    cta: {
      kicker: "Let's work together",
      title: 'Need a site, a tool, or a',
      titleAccent: 'visual?',
      text: "Tell me what you need and your timeline. I'll reply with a straightforward plan and estimate.",
      primary: { label: 'Start a project', href: markmix('/contact') },
      secondary: { label: 'Just say hello', href: '/contact' },
    },
    showSections: { facts: true, doing: true, now: true, work: true, tools: true, uses: true, cta: true },
    layout: [
      { id: 'work', show: true },
      { id: 'tools', show: true },
      { id: 'now', show: true },
      { id: 'cta', show: true },
      { id: 'doing', show: false },
      { id: 'uses', show: false },
    ],
    // Simple and in a sensible order: who I am → what I've made → let's talk.
    // Tools, Now and Uses are linked from the footer instead.
    blocks: [
      { id: 'work', show: true },
      { id: 'cta', show: true },
      { id: 'tools', show: false },
      { id: 'now', show: false },
      { id: 'doing', show: false },
      { id: 'uses', show: false },
    ],
    showFacts: false,
    classicLayout: false,
    space: {
      kicker: 'My space', title: 'A little about', titleAccent: 'me.',
      studying: { label: 'Studying', value: 'BSc Information Technology', detail: 'KNUST · Kumasi' },
      showClock: true, showPlace: true, place: 'Kumasi, Ghana',
      show: { now: true, study: true, writing: true, projects: true, setup: true, photos: true, markmix: true, learning: true, github: true },
      learning: {
        title: 'Currently learning',
        items: [
          { name: 'Linux & the command line', note: 'Daily driving endeavourOS', progress: '60' },
          { name: 'Python', note: 'Scripts and small tools', progress: '40' },
          { name: 'Cybersecurity basics', note: 'Networks, passwords, threats', progress: '25' },
        ],
      },
      github: { title: 'On GitHub', username: 'onebismark', count: '4' },
      markmix: { title: 'Markmix Digital', text: 'I also run a small digital studio that builds websites, web apps and free browser tools.', href: markmix('/') },
      signoff: {
        title: 'Say', titleAccent: 'hello.',
        text: 'Want to talk tech, uni life, photography or an idea? My inbox is always open.',
        primary: { label: 'Send a message', href: '/contact' },
        secondary: { label: 'Write a guest post', href: '/guest' },
      },
    },
  },

  tools: {
    title: 'Web',
    titleAccent: 'tools',
    intro: 'Free tools from Markmix Digital, including MXPass. Everything runs in your browser, so your files never leave your device.',
    metaDescription: 'Free browser tools from Markmix Digital, including the MXPass password manager. Nothing is uploaded.',
    // Used by the homepage's "Free tools" section. The tools themselves are on the Markmix site.
    items: [
      { name: 'MXPass', href: markmix('/tools/mxpass'), text: 'Private, offline password manager. Works with KeePass files.' },
      { name: 'QR Code Generator', href: markmix('/tools/qr-code-generator'), text: 'Clean QR codes for links, text, Wi-Fi and contacts.' },
      { name: 'ZIP Creator', href: markmix('/tools/zip-creator'), text: 'Bundle files into a ZIP right in your browser.' },
      { name: 'ZIP Extractor', href: markmix('/tools/zip-extractor'), text: "Open ZIP archives and download what's inside." },
      { name: 'File Converter', href: markmix('/tools/file-converter'), text: 'Convert images to PNG, JPG, WebP or AVIF and shrink them.' },
      { name: 'Age Calculator', href: markmix('/tools/age-calculator'), text: "Your exact age, and the time you've spent on earth." },
    ],
  },

  blog: {
    seo: seo(),
    kicker: 'Blog',
    title: 'Notes on the',
    titleAccent: 'craft.',
    intro: "Web development, browser tools, design and photography: what I'm learning and building.",
    guestCtaLabel: 'Write a guest post',
    metaDescription: 'Notes on web development, browser tools, design, photography and the craft behind Markmix Digital.',
  },

  projects_page: {
    seo: seo(),
    tag: 'Projects & work',
    title: 'Selected',
    titleAccent: 'Projects',
    subtitle: 'Browser utilities, web builds, and visual/photography work.',
    metaDescription: 'Selected projects by Bismark Agyapong and Markmix Digital: browser utilities, web builds, and visual/photography work.',
  },

  emails: {
    contactAutoReply: true,
    contactSubject: 'Thanks for getting in touch',
    contactBody: "Hi {name},\n\nThanks for your message. I've received it and will reply within 24–48 hours.\n\nFor reference, here's what you sent:\n\n{message}",
    guestAutoReply: true,
    guestSubject: 'We received your guest post: {title}',
    guestBody: 'Hi {name},\n\nThanks for submitting "{title}". I review every submission personally and will get back to you within 5–7 business days.',
    signature: '— Bismark Agyapong\nhttps://lordbismark.me',
    newsletterSignupTitle: 'Get new posts by email',
    newsletterSignupText: 'An occasional email when I publish something new. No spam, unsubscribe anytime.',
  },

  photography: {
    seo: seo(),
    kicker: 'Photography',
    title: 'Portraits, monochrome',
    titleAccent: '& moments.',
    intro: 'A selection of portrait, monochrome and event work from Kumasi and beyond.',
    metaDescription: 'Photography by Bismark Agyapong (Lord Bismark): portraits, monochrome and event work from Kumasi, Ghana.',
  },

  notfound: {
    kicker: '404',
    title: "This page doesn't exist.",
    text: 'It may have been moved or hidden. Try the home page or the blog instead.',
    primary: { label: 'Go home', href: '/' },
    secondary: { label: 'Read the blog', href: '/blog' },
  },
};

export type SettingsKey = keyof SiteContent;
export const SETTINGS_KEYS = Object.keys(defaults) as SettingsKey[];
