import { serviceClient } from './supabase';

export interface PublicComment { id: string; name: string; body: string; created_at: string; is_author: boolean }

/** Approved comments for a post: only public fields (never email addresses). */
export async function getApprovedComments(slug: string): Promise<PublicComment[]> {
  try {
    const db = serviceClient();
    if (!db) return [];
    const { data, error } = await db.from('comments').select('id,name,body,created_at,is_author').eq('post_slug', slug).eq('status', 'approved').order('created_at');
    if (error) { console.error('[comments]', error.message); return []; }
    return (data as PublicComment[]) ?? [];
  } catch (e) {
    console.error('[comments]', e);
    return [];
  }
}
