// Single source of truth for Lord Bismark's details (taken from the About, Now, Uses,
// Services, Projects, Company and Tools pages). Edit here and the homepage updates.

export const profile = {
  name: 'Bismark Agyapong',
  alias: 'Lord Bismark',
  handle: '@onebismark',
  roles: ['Web Developer', 'Photographer', 'IT Student'],
  studio: 'Markmix Digital',
  studioSince: 2023,
  location: 'Kumasi, Ghana',
  school: 'KNUST',
  email: 'iamlordbismark@gmail.com',
  intro:
    'I build fast, lightweight web tools and clean visual work, with purpose rather than noise. I study Information Technology at KNUST and run Markmix Digital, my studio for responsive web apps, browser utilities and photography.',
  values: ['Clarity', 'Autonomy', 'Deliberate craft'],
};

export const socials = [
  { label: 'GitHub', href: 'https://github.com/onebismark', handle: 'onebismark' },
  { label: 'X', href: 'https://x.com/onebismark_', handle: '@onebismark_' },
  { label: 'LinkedIn', href: 'https://www.linkedin.com/in/bismark-agyapong', handle: 'bismark-agyapong' },
  { label: 'All links', href: 'https://lordbismark.bio.link', handle: 'bio.link' },
];

export const doing = [
  { title: 'Web development', text: 'Responsive sites and interfaces with HTML, CSS and JavaScript, delivered fast and static-first.' },
  { title: 'Browser utilities', text: 'Client-side tools such as generators, calculators and converters that run entirely on your device.' },
  { title: 'Photography & design', text: 'Portraits, monochrome work, flyers and photo edits with clear visual hierarchy.' },
  { title: 'Systems & security', text: 'Linux workflows, open-source software, backend systems and a growing focus on cybersecurity.' },
];

export const now = {
  updated: 'December 2026',
  items: [
    { title: 'University & code', text: 'Level 100 BSc Information Technology at KNUST, alongside responsive web development and browser utilities.' },
    { title: 'Markmix Digital', text: 'Running the studio since 2023: clean web tools, visual designs and monochrome/portrait photography.' },
    { title: 'Systems & craft', text: 'Refining Linux and desktop workflows, prompt engineering, and structured daily notes in a physical journal.' },
  ],
};

export const projects = [
  {
    title: 'Client-side web utilities suite',
    tag: 'Markmix Digital',
    text: 'ZIP Creator & Extractor, QR Code Generator, Age Calculator and File Converter, built for quick local use.',
    tech: ['HTML5', 'CSS3', 'JavaScript'],
    href: '/tools',
  },
  {
    title: 'Responsive web & profile pages',
    tag: 'Web',
    text: 'Clean, responsive pages with theme toggling, accessible navigation and low-overhead static delivery.',
    tech: ['Astro', 'CSS', 'Vercel'],
    href: 'https://github.com/onebismark',
  },
  {
    title: 'Monochrome, portrait & flyer work',
    tag: 'Visuals',
    text: 'Portrait edits, monochrome film-grain silhouettes, flyers and print-ready layouts.',
    tech: ['Photoshop', 'Portraits', 'Print'],
    href: '/contact',
  },
];

export const tools = [
  { name: 'QR Code Generator', href: '/tools/qr-code-generator', text: 'Clean QR codes for links, text, Wi-Fi and contacts.' },
  { name: 'ZIP Creator', href: '/tools/zip-creator', text: 'Bundle files into a ZIP right in your browser.' },
  { name: 'ZIP Extractor', href: '/tools/zip-extractor', text: 'Open ZIP archives and download what\'s inside.' },
  { name: 'Age Calculator', href: '/tools/age-calculator', text: 'Your exact age, and the time you\'ve spent on earth.' },
];

export const uses = [
  { label: 'Laptops', value: 'ThinkPad T480 & Lenovo Chromebook' },
  { label: 'Phones', value: 'Galaxy A56 & iPhone X' },
  { label: 'OS', value: 'endeavourOS, ChromeOS & Windows 11' },
  { label: 'Stack', value: 'HTML, CSS, JavaScript & Python' },
  { label: 'Design', value: 'Photoshop & PixelLab' },
  { label: 'Security', value: 'KeePass & Strongbox' },
];
