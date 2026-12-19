import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import WebSocketImpl from 'ws';

// supabase-js creates a realtime (WebSocket) client up front. Node 22+ has WebSocket built in;
// on older runtimes (e.g. Vercel set to Node 20) it would crash, so fall back to the `ws` package.
const realtime = typeof globalThis.WebSocket === 'undefined'
  ? { transport: WebSocketImpl as unknown as typeof WebSocket }
  : undefined;
const serverOptions = { auth: { persistSession: false, autoRefreshToken: false }, ...(realtime && { realtime }) };

export interface Post {
  id: string;
  slug: string;
  title: string;
  excerpt: string | null;
  content: string;
  category: string | null;
  cover_url: string | null;
  author_name: string;
  status: 'draft' | 'published';
  published_at: string | null;
  created_at: string;
  updated_at: string;
  seo_title?: string | null;
  seo_description?: string | null;
  og_image_url?: string | null;
}

export interface Project {
  id: string;
  title: string;
  category: string;
  description: string;
  tech: string[];
  url: string | null;
  link_label: string | null;
  sort_order: number;
  published: boolean;
  /** The story behind the project, shown at /projects/<slug> (all optional). */
  slug?: string | null;
  year?: string | null;
  role?: string | null;
  cover?: string | null;
  repo_url?: string | null;
  problem?: string | null;
  build?: string | null;
  learned?: string | null;
  screenshots?: string[] | null;
}

const slugify = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80);
/** The address of a project's own page: its saved slug, or one made from the title. */
export const projectSlug = (p: Pick<Project, 'title' | 'slug'>) => (p.slug?.trim() ? slugify(p.slug) : slugify(p.title));
/** A project gets its own page once it has some story to tell. */
export const hasStory = (p: Partial<Project>) => !!(p.problem?.trim() || p.build?.trim() || p.learned?.trim() || (p.screenshots ?? []).some(Boolean));

export interface GuestSubmission {
  id: string;
  full_name: string;
  email: string;
  website: string | null;
  bio: string | null;
  title: string;
  category: string | null;
  excerpt: string | null;
  content: string;
  topics: string[];
  image_urls: string[];
  status: 'pending' | 'approved' | 'rejected';
  admin_notes: string | null;
  post_id: string | null;
  created_at: string;
  reviewed_at: string | null;
}

export interface Message {
  id: string;
  source: string;
  name: string;
  email: string;
  company: string | null;
  subject: string | null;
  message: string;
  is_read: boolean;
  created_at: string;
}

const url = import.meta.env.PUBLIC_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.PUBLIC_SUPABASE_ANON_KEY as string | undefined;

export const supabaseConfigured = Boolean(url && anonKey);

/** Read-only client for public data (published posts/projects). Safe on server and in the browser. */
export function publicClient(): SupabaseClient | null {
  if (!url || !anonKey) return null;
  try { return createClient(url, anonKey, serverOptions); } catch (e) { console.error('[supabase] public client', e); return null; }
}

/** Server-only client with the service-role key (bypasses RLS). Never import into client code. */
export function serviceClient(): SupabaseClient | null {
  const key = import.meta.env.SUPABASE_SERVICE_ROLE_KEY as string | undefined;
  if (!url || !key) return null;
  try { return createClient(url, key, serverOptions); } catch (e) { console.error('[supabase] service client', e); return null; }
}

export async function getPublishedPosts(): Promise<Post[]> {
  try {
    const db = publicClient();
    if (!db) return [];
    const { data, error } = await db
      .from('posts')
      .select('*')
      .eq('status', 'published')
      .or(`published_at.is.null,published_at.lte.${new Date().toISOString()}`) // scheduled posts wait
      .order('published_at', { ascending: false });
    if (error) { console.error('[posts]', error.message); return []; }
    return (data as Post[]) ?? [];
  } catch (e) {
    console.error('[posts]', e);
    return [];
  }
}

export async function getPost(slug: string): Promise<Post | null> {
  try {
    // Dashboard preview: the post as you're editing it (drafts and scheduled posts too).
    const { inPreview } = await import('./preview-scope');
    if (inPreview()) {
      const admin = serviceClient();
      if (admin) {
        const { loadDrafts } = await import('./content');
        const { data: saved } = await admin.from('posts').select('*').eq('slug', slug).maybeSingle();
        const draft = (await loadDrafts(`post:${slug}`, { '': (saved as Post | null)?.updated_at }))[''] as Post | undefined;
        return draft ? ({ ...((saved as Post) ?? {}), ...draft } as Post) : ((saved as Post) ?? null);
      }
    }
    const db = publicClient();
    if (!db) return null;
    const { data, error } = await db.from('posts').select('*').eq('slug', slug).eq('status', 'published')
      .or(`published_at.is.null,published_at.lte.${new Date().toISOString()}`).maybeSingle();
    if (error) { console.error('[post]', error.message); return null; }
    return data as Post | null;
  } catch (e) {
    console.error('[post]', e);
    return null;
  }
}

export async function getProjects(): Promise<Project[] | null> {
  try {
    const db = publicClient();
    if (!db) return null;
    const { data, error } = await db.from('projects').select('*').eq('published', true).order('sort_order');
    if (error) { console.error('[projects]', error.message); return null; }
    return data as Project[];
  } catch (e) {
    console.error('[projects]', e);
    return null;
  }
}
