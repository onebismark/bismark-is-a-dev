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
  /** Built-in sections that can be switched off (their pages answer "not found" and links to them disappear). */
  pages: { blog: boolean; photography: boolean; projects: boolean; search: boolean };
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
  /** Verified another way (DNS through Cloudflare, Google Analytics…), so no code is needed here. */
  googleVerifiedElsewhere: boolean;
  bingVerifiedElsewhere: boolean;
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
    /** Cards in order, each shown or hidden (newer than "show"; see lib/home-cards.ts). */
    cards: { id: string; show: boolean }[];
    /** Show the "A little about me" heading above the cards. */
    showHeading: boolean;
    /** Things you're learning now; progress is 0–100 (blank hides the bar). */
    learning: { title: string; items: { name: string; note: string; progress: string }[] };
    /** Your latest public GitHub repositories, fetched automatically. */
    github: { title: string; username: string; count: string; /** Repositories whose name or description contains any of these words are not shown. */ hide: string[] };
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

/** One line on the CV: a job, a school, a project or a group of skills. Blank parts are skipped. */
export interface CvEntry { title: string; org: string; place: string; dates: string; text: string; bullets: string[] }
export interface CvSection { title: string; /** Two columns (good for skills). */ columns: boolean; entries: CvEntry[] }
/** One version of the CV (general, academic or work): its own wording and sections. */
export interface CvVersion {
  /** Show this version as a page (/cv, /cv/academic, /cv/work). */
  show: boolean;
  /** Offer this version as a PDF download button. */
  download: boolean;
  /** Name on the tab and download button, e.g. "Academic CV". */
  label: string;
  headline: string;
  about: string;
  sections: CvSection[];
  /** Your own PDF instead of the automatic one (blank = automatic). */
  pdfUrl: string;
}
export interface CvContent extends CvVersion {
  seo: PageSeo;
  /** Turn every CV page off (404). */
  enabled: boolean;
  /** Add a "CV" button next to your links at the top of the homepage. */
  linkOnHome: boolean;
  name: string;
  email: string;
  showEmail: boolean;
  phone: string;
  location: string;
  links: Link[];
  updated: string;
  metaDescription: string;
  /** Older single-CV settings (kept so saved values still work). */
  pdfButton?: boolean;
  pdfLabel?: string;
  /** The other two versions; the general CV is the fields above. */
  academic: CvVersion;
  work: CvVersion;
}

/** A short "today I learned" note. */
export interface TilEntry { date: string; title: string; text: string; tags: string[]; link: string }
export interface TilContent {
  seo: PageSeo;
  show: boolean;
  kicker: string; title: string; titleAccent: string; intro: string;
  /** Show the newest note in the "Currently learning" card on the homepage. */
  showOnHome: boolean;
  entries: TilEntry[];
  metaDescription: string;
}

/** One row on /links: a button, a section heading, or a YouTube video. */
export interface LinkItem {
  type: 'link' | 'header' | 'video';
  title: string;
  url?: string;
  /** Small second line under the title. */
  note?: string;
  /** Icon: 'auto' picks one from the address; or a network name like 'whatsapp'; or 'none'. */
  icon?: string;
  /** Make this button stand out (one or two at most). */
  highlight?: boolean;
  /** Only show from / until this date (YYYY-MM-DD). Leave empty to always show. */
  start?: string;
  end?: string;
  hidden?: boolean;
}
export interface LinkSocial { network: string; url: string }
export interface LinkUpdate { title: string; text?: string; date?: string; url?: string; image?: string }
export interface LinksContent {
  seo: PageSeo;
  show: boolean;
  name: string;
  bio: string;
  location: string;
  socials: LinkSocial[];
  items: LinkItem[];
  updates: LinkUpdate[];
  showPosts: boolean;
  postsCount: number;
  showNewsletter: boolean;
  newsletterTitle: string;
  newsletterText: string;
  showShare: boolean;
  /** The site's menu bar at the top of /links. */
  showMenu: boolean;
  /** The big site footer (menu, socials, legal links) at the bottom of /links. */
  showSiteFooter: boolean;
  /** The small one-line footer at the bottom of /links. */
  showSmallFooter: boolean;
  /** Its words: blank = "lordbismark.me · © year Your name". */
  smallFooterText: string;
  /** Space between buttons: roomy (more space) or compact (the earlier, tighter look). */
  spacing: 'roomy' | 'compact';
  /** Social icons: in circles, or plain icons. */
  iconStyle: 'circles' | 'plain';
  metaDescription: string;
}

/** Your own words and picture for one address when it's shared (blank = automatic). */
export interface ShareOverride {
  path: string; title: string; description: string; image: string; imageAlt: string; kicker: string;
  /** Picture in this page's preview: '' = follow the site setting, 'on' = show one, 'off' = text only. Choosing a picture turns it on. */
  picture?: '' | 'on' | 'off';
  /** Your photo on this page's made-for-you card: '' = follow the site setting, 'on' = show it, 'off' = hide it. */
  photo?: '' | 'on' | 'off';
}
/** Link previews (WhatsApp, Blacksky, X, LinkedIn, Facebook, Slack…): the look of the made-for-you images and per-page wording. */
export interface ShareContent {
  /** Pictures in link previews: 'on' = every page shows its card (default); 'off' = text-only (title, text, address) unless a page turns its picture on. */
  pictures: 'off' | 'on';
  /** Name above the title in Facebook and LinkedIn previews (og:site_name). Blank = Site → Site title. */
  siteName: string;
  /** Picture for every page that has none of its own. Blank = a made-for-you image per page. */
  defaultImage: string;
  /** The made-for-you images. */
  card: { showPhoto: boolean; photo: string; showBadge: boolean; /** Picture in the small round badge by your name. Blank = your brand mark (Site). */ badge?: string; background: string; accent: string; footerLeft: string; footerRight: string };
  pages: ShareOverride[];
}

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
  cv: CvContent;
  til: TilContent;
  links: LinksContent;
  share: ShareContent;
}

const head = (kicker: string, title: string, titleAccent: string, linkLabel = '', linkHref = ''): SectionHead => ({ kicker, title, titleAccent, linkLabel, linkHref });

// Short helpers for the built-in CVs.
const ent = (title: string, org: string, place: string, dates: string, bullets: string[] = []): CvEntry => ({ title, org, place, dates, text: '', bullets });
const txt = (title: string, text: string): CvEntry => ({ title, org: '', place: '', dates: '', text, bullets: [] });
const sec = (title: string, entries: CvEntry[], columns = false): CvSection => ({ title, columns, entries });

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
    pages: { blog: true, photography: true, projects: true, search: true },
    socials: [
      { label: 'GitHub', href: 'https://github.com/onebismark', handle: 'onebismark' },
      { label: 'Blacksky', href: 'https://blacksky.community/profile/did:plc:n2romueix7j5qqlc6n4263qv', handle: '@bismark.blacksky.app' },
      { label: 'LinkedIn', href: 'https://www.linkedin.com/in/bismark-agyapong', handle: 'bismark-agyapong' },
      { label: 'All links', href: '/links', handle: 'lordbismark.me/links' },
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
    googleVerifiedElsewhere: false,
    bingVerifiedElsewhere: false,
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
        { title: 'Systems & security', text: 'Linux on my own machines, open-source software and a growing focus on cybersecurity.' },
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
      // A short homepage: what you're doing, your writing and your work. Turn others on in Dashboard → Homepage.
      cards: [
        { id: 'now', show: true }, { id: 'writing', show: true }, { id: 'projects', show: true }, { id: 'signoff', show: true },
        { id: 'study', show: false }, { id: 'learning', show: false }, { id: 'github', show: false }, { id: 'setup', show: false }, { id: 'photos', show: false }, { id: 'markmix', show: false },
      ],
      showHeading: true,
      learning: {
        title: 'Currently learning',
        items: [
          { name: 'Linux & the command line', note: 'Daily driving endeavourOS', progress: '60' },
          { name: 'Python', note: 'Scripts and small tools', progress: '40' },
          { name: 'Cybersecurity basics', note: 'Networks, passwords, threats', progress: '25' },
        ],
      },
      github: { title: 'On GitHub', username: 'onebismark', count: '4', hide: ['radio'] },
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
    metaDescription: 'Projects by Bismark Agyapong (Lord Bismark): MXPass password manager, MX Drive encrypted cloud drive, browser utilities, websites and photography.',
  },

  emails: {
    contactAutoReply: true,
    contactSubject: 'Thanks for getting in touch',
    contactBody: "Hi {name},\n\nThanks for your message. I've received it and usually reply within 24 hours.\n\nFor reference, here's what you sent:\n\n{message}",
    guestAutoReply: true,
    guestSubject: 'We received your guest post: {title}',
    guestBody: 'Hi {name},\n\nThanks for submitting "{title}". I review every submission personally and will get back to you within 3 days.',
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

  cv: {
    seo: seo(),
    enabled: true,
    linkOnHome: true,
    name: 'Bismark Agyapong',
    email: 'agyapongb01@gmail.com',
    showEmail: true,
    phone: '',
    location: 'Kumasi, Ghana',
    links: [
      { label: 'lordbismark.me', href: 'https://lordbismark.me' },
      { label: 'github.com/onebismark', href: 'https://github.com/onebismark' },
      { label: 'linkedin.com/in/bismark-agyapong', href: 'https://www.linkedin.com/in/bismark-agyapong' },
    ],
    updated: 'December 2026',
    metaDescription: 'CV of Bismark Agyapong (Lord Bismark): IT student at KNUST, self-taught web developer getting into cybersecurity, in Kumasi, Ghana.',

    // ── General CV (/cv) ──
    show: true,
    download: true,
    label: 'General CV',
    headline: 'IT student at KNUST · Web developer · Getting into cybersecurity',
    about: 'I am a Level 100 Information Technology student at KNUST and a self-taught web developer. I build small, practical web tools and websites, and I work part-time as a photographer.\n\nI am good at using AI to solve problems: I break a problem into clear steps, use AI tools to research, debug and build faster, and test the results before I rely on them. I am now moving into cybersecurity, starting with networking, Linux and security fundamentals.',
    pdfUrl: '',
    sections: [
      sec('Education', [
        ent('BSc Information Technology', 'Kwame Nkrumah University of Science and Technology (KNUST)', 'Kumasi, Ghana', '2026 – Present', ['Level 100. Courses include programming, discrete mathematics and calculus.']),
        ent('West African Senior School Certificate Examination (WASSCE)', 'Bechem Business College', 'Bechem, Ahafo, Ghana', '2026', ['General Science: Physics, Chemistry, Biology and Elective Mathematics.', 'Took an extra semester on my own initiative to resit papers and improve my grades for university entry.']),
        ent('Senior High School', 'Oduko Boatemaa SHS & Kumasi Senior High Technical School', '', '2023 – 2025', ['Studied core sciences and mathematics.']),
        ent('Basic Education Certificate Examination (BECE)', "Asuofua D/A Junior High School 'D'", 'Asuofua, Ashanti, Ghana', '2020 – 2022'),
      ]),
      sec('Projects', [
        ent('MXPass: password manager', 'lordbismark.me/tools/mxpass', '', '', ['Opens and saves KeePass (.kdbx) password vaults right in the browser.', 'Built with AI coding assistants: I decided what it should do, then tested and refined it.']),
        ent('MX Drive: private cloud drive', 'Personal project', '', '', ['A private, sign-in protected drive for my own files.']),
        ent('Websites', 'lordbismark.me · Markmix Digital · Oscar Wizzy Foundation', '', '', ['Built and run my personal site, my studio’s site and a website for the Oscar Wizzy Foundation, with AI coding assistants.']),
        ent('Browser utilities', 'Open source on GitHub', '', '', ['A ZIP extractor, ZIP creator, live QR-code generator and age calculator that run entirely in the browser.']),
      ]),
      sec('Work experience', [
        ent('Founder', 'Markmix Digital', 'Kumasi, Ghana', '2023 – Present', ['Run a small online studio for websites, browser tools and photography.', 'Plan, build, deploy and look after client and personal websites.']),
        ent('Photographer & Printing Press Assistant', 'Body 2 Multimedia', 'Asuofua, Kumasi, Ghana', 'Sep 2025 – Present', ['Operate printing presses and photograph clients and local events.', 'Prepare images and layouts for print, with accurate margins and clean final assembly.', 'Worked part-time while studying for my 2026 examinations.']),
      ]),
      sec('Skills', [
        txt('Web development', 'HTML5, CSS3, JavaScript, responsive layouts.'),
        txt('AI-assisted problem solving', 'Breaking problems into clear steps, writing precise prompts, and testing AI output before using it.'),
        txt('Hosting & cloud services', 'Vercel, Netlify and Render (deploying), Supabase (database and sign-in), Resend (email).'),
        txt('Security basics', 'Password managers (KeePass), strong passwords, encrypted backups.'),
        txt('Tools & systems', 'Git & GitHub, Linux (endeavourOS) for daily use, Markdown.'),
        txt('Media & production', 'Camera operation, photo editing, graphic layouts, print press work.'),
      ], true),
      sec('Currently learning', [
        txt('Cybersecurity fundamentals', 'How networks work, common threats, and how to protect accounts and systems.'),
        txt('Linux command line & Python', 'Everyday Linux use and small Python scripts.'),
      ], true),
      sec('Languages', [txt('English', 'Fluent'), txt('Twi', 'Native')], true),
    ],

    // ── Academic CV (/cv/academic): for university, scholarships and research ──
    academic: {
      show: true,
      download: true,
      label: 'Academic CV',
      headline: 'BSc Information Technology student, KNUST',
      about: 'I am a Level 100 BSc Information Technology student at KNUST with a background in General Science. I want to build a strong foundation in computing and specialise in cybersecurity.\n\nOutside class I teach myself by building real projects, from browser tools to a password manager, and I use AI tools carefully to learn faster: I check and test what they produce instead of copying it.',
      pdfUrl: '',
      sections: [
        sec('Education', [
          ent('BSc Information Technology', 'Kwame Nkrumah University of Science and Technology (KNUST)', 'Kumasi, Ghana', '2026 – Present', ['Level 100.', 'Current courses include programming, discrete mathematics and calculus.']),
          ent('West African Senior School Certificate Examination (WASSCE)', 'Bechem Business College', 'Bechem, Ahafo, Ghana', 'Jan 2026 – Jun 2026', ['General Science track: Physics, Chemistry, Biology and Elective Mathematics.', 'Took an extra semester on my own initiative to resit papers and improve my grades for university entry.']),
          ent('Senior High School Studies', 'Oduko Boatemaa SHS & Kumasi Senior High Technical School', '', 'Jan 2023 – Sep 2025', ['Studied core sciences and mathematics, which built my analytical and logical reasoning.', 'Kept a steady focus on science electives across a change of school.']),
          ent('Basic Education Certificate Examination (BECE)', "Asuofua D/A Junior High School 'D'", 'Asuofua, Ashanti, Ghana', '2020 – 2022'),
        ]),
        sec('Academic interests', [
          txt('Cybersecurity', 'How networks and systems are attacked and defended; protecting accounts and data.'),
          txt('Web systems', 'How websites, databases and sign-in systems fit together.'),
          txt('Computing with AI', 'Using AI tools responsibly to learn and solve problems.'),
        ], true),
        sec('Independent projects', [
          ent('MXPass: password manager', 'Self-directed', '', '', ['Opens and saves KeePass (.kdbx) password vaults in the browser.', 'Taught me how encrypted password files and safe storage work.']),
          ent('MX Drive: private cloud drive', 'Self-directed', '', '', ['A sign-in protected drive for my own files; taught me about accounts, databases and access control.']),
          ent('Browser utilities', 'Open source on GitHub', '', '', ['ZIP extractor and creator, live QR-code generator and age calculator, all running in the browser.']),
        ]),
        sec('Skills', [
          txt('Computing', 'HTML5, CSS3, JavaScript; learning Python.'),
          txt('Systems & tools', 'Linux (endeavourOS), Git & GitHub, Supabase, Vercel.'),
          txt('Study & research', 'Breaking problems into steps, using AI tools to research and checking sources.'),
          txt('Security basics', 'Password managers, strong passwords, encrypted backups.'),
        ], true),
        sec('Work experience', [
          ent('Photographer & Printing Press Assistant', 'Body 2 Multimedia', 'Asuofua, Kumasi, Ghana', 'Sep 2025 – Present', ['Worked part-time alongside my studies and 2026 examinations.']),
          ent('Founder', 'Markmix Digital', 'Kumasi, Ghana', '2023 – Present', ['Small online studio for websites, browser tools and photography.']),
        ]),
        sec('Languages', [txt('English', 'Fluent'), txt('Twi', 'Native')], true),
        sec('References', [txt('', 'Available on request.')]),
      ],
    },

    // ── Work CV (/cv/work): for jobs and internships ──
    work: {
      show: true,
      download: true,
      label: 'Work CV',
      headline: 'Web developer & IT student · Getting into cybersecurity',
      about: 'Self-taught web developer and Level 100 IT student at KNUST. I build and deploy websites and browser tools, and I use AI tools efficiently to solve problems: I break the job into clear steps, build quickly with AI, and test everything before it goes live. Currently building my skills in cybersecurity. Available for internships, part-time and remote work.',
      pdfUrl: '',
      sections: [
        sec('Experience', [
          ent('Founder', 'Markmix Digital', 'Kumasi, Ghana', '2023 – Present', ['Run a small online studio offering websites, browser tools and photography.', 'Plan, build, deploy and look after websites, including the studio’s own site and a website for the Oscar Wizzy Foundation.', 'Deploy with Vercel and Netlify, and set up databases, sign-in and email with Supabase and Resend.']),
          ent('Photographer & Printing Press Assistant', 'Body 2 Multimedia', 'Asuofua, Kumasi, Ghana', 'Sep 2025 – Present', ['Operate printing presses and photograph clients and local events.', 'Prepare images and layouts for print, with accurate margins and clean final assembly.']),
        ]),
        sec('Projects', [
          ent('MXPass: password manager', 'lordbismark.me/tools/mxpass', '', '', ['Opens and saves KeePass (.kdbx) password vaults in the browser; built with AI coding assistants.']),
          ent('MX Drive: private cloud drive', 'Personal project', '', '', ['Sign-in protected file storage for my own files.']),
          ent('lordbismark.me', 'Personal website', '', '', ['Blog, photography, projects and a full dashboard to edit everything without code.']),
          ent('Browser utilities', 'Open source on GitHub', '', '', ['ZIP extractor and creator, live QR-code generator and age calculator.']),
        ]),
        sec('Skills', [
          txt('Web development', 'HTML5, CSS3, JavaScript, responsive layouts.'),
          txt('Hosting & services', 'Vercel, Netlify, Render, Supabase, Resend.'),
          txt('AI-assisted work', 'Clear prompts, fast building, testing and checking every result.'),
          txt('Security basics', 'Password managers, strong passwords, encrypted backups.'),
          txt('Tools', 'Git & GitHub, Linux (endeavourOS), Markdown.'),
          txt('Media', 'Photography, photo editing, graphic layouts, printing.'),
        ], true),
        sec('Education', [
          ent('BSc Information Technology', 'KNUST', 'Kumasi, Ghana', '2026 – Present', ['Level 100.']),
          ent('WASSCE, General Science', 'Bechem Business College', 'Bechem, Ahafo, Ghana', '2026'),
        ]),
        sec('Languages', [txt('English', 'Fluent'), txt('Twi', 'Native')], true),
        sec('References', [txt('', 'Available on request.')]),
      ],
    },
  },

  til: {
    seo: seo(),
    show: true,
    kicker: 'Learning log',
    title: 'Today I',
    titleAccent: 'learned.',
    intro: 'Short notes on things I pick up while studying and building: a few lines each, newest first.',
    showOnHome: true,
    entries: [],
    metaDescription: 'A learning log by Bismark Agyapong: short notes on web development, IT and photography, newest first.',
  },

  links: {
    seo: seo(),
    show: true,
    name: 'Lord Bismark',
    bio: 'IT student at KNUST, Linux enthusiast and founder of Markmix Digital. Building secure, simple things for the web.',
    location: 'Kumasi, Ghana',
    socials: [
      { network: 'whatsapp', url: 'https://wa.me/233552628597' },
      { network: 'blacksky', url: 'https://blacksky.community/profile/did:plc:n2romueix7j5qqlc6n4263qv' },
      { network: 'github', url: 'https://github.com/onebismark' },
      { network: 'linkedin', url: 'https://www.linkedin.com/in/bismark-agyapong' },
      { network: 'youtube', url: 'https://www.youtube.com/@onebismark' },
      { network: 'instagram', url: 'https://www.instagram.com/onebismark_' },
      { network: 'tiktok', url: 'https://www.tiktok.com/@iambismark' },
      { network: 'x', url: 'https://x.com/onebismark_' },
      { network: 'threads', url: 'https://www.threads.net/@onebismark_' },
      { network: 'facebook', url: 'https://www.facebook.com/onebismarkk' },
      { network: 'snapchat', url: 'https://www.snapchat.com/@onebismark' },
      { network: 'telegram', url: 'https://t.me/onebismark' },
      { network: 'email', url: 'mailto:hello@lordbismark.me' },
    ],
    items: [
      { type: 'link', title: 'Markmix Digital', note: 'Websites, apps and tech help for your business', url: 'https://markmix-digital.vercel.app', icon: 'markmix', highlight: true },
      { type: 'link', title: 'Message me on WhatsApp', note: 'Fastest way to reach me', url: 'https://wa.me/233552628597', icon: 'whatsapp' },
      { type: 'link', title: 'Follow me on Blacksky', url: 'https://blacksky.community/profile/did:plc:n2romueix7j5qqlc6n4263qv', icon: 'blacksky' },
      { type: 'header', title: 'My work' },
      { type: 'link', title: 'Projects', note: 'MXPass, MX Drive and more', url: '/projects', icon: 'auto' },
      { type: 'link', title: 'Blog', url: '/blog', icon: 'auto' },
      { type: 'link', title: 'CV', url: '/cv', icon: 'auto' },
      { type: 'link', title: 'GitHub', url: 'https://github.com/onebismark', icon: 'github' },
      { type: 'header', title: 'Get in touch' },
      { type: 'link', title: 'Contact form', note: 'I usually reply within 24 hours', url: '/contact', icon: 'auto' },
    ],
    updates: [],
    showPosts: true,
    postsCount: 3,
    showNewsletter: true,
    newsletterTitle: '',
    newsletterText: '',
    showShare: true,
    showMenu: true,
    showSiteFooter: false,
    showSmallFooter: true,
    smallFooterText: '',
    spacing: 'roomy',
    iconStyle: 'circles',
    metaDescription: 'All of Lord Bismark’s links in one place: WhatsApp, Blacksky, GitHub, LinkedIn, YouTube, Instagram, TikTok, the blog, projects and Markmix Digital.',
  },

  share: {
    pictures: 'on',
    siteName: '',
    defaultImage: '',
    card: { showPhoto: false, photo: '', showBadge: true, background: '', accent: '', footerLeft: 'lordbismark.me', footerRight: '' },
    pages: [],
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
