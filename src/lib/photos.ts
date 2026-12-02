import { publicClient } from './supabase';

export interface Album { id: string; slug: string; title: string; description: string; cover_url: string | null; sort_order: number; photo_count?: number }
export interface Photo { id: string; album_id: string; url: string; thumb_url: string | null; width: number | null; height: number | null; caption: string; alt: string; sort_order: number }

/** Published albums with a cover (explicit, or the first photo) and photo count. */
export async function getAlbums(): Promise<Album[]> {
  try {
    const db = publicClient();
    if (!db) return [];
    const { data, error } = await db.from('albums').select('id,slug,title,description,cover_url,sort_order,photos(thumb_url,url,sort_order)').order('sort_order').order('created_at');
    if (error) { console.error('[albums]', error.message); return []; }
    return (data ?? []).map((a: any) => {
      const photos = [...(a.photos ?? [])].sort((x: any, y: any) => x.sort_order - y.sort_order);
      return { ...a, photos: undefined, photo_count: photos.length, cover_url: a.cover_url || photos[0]?.thumb_url || photos[0]?.url || null };
    });
  } catch (e) {
    console.error('[albums]', e);
    return [];
  }
}

export async function getAlbum(slug: string): Promise<{ album: Album; photos: Photo[] } | null> {
  try {
    const db = publicClient();
    if (!db) return null;
    const { data: album } = await db.from('albums').select('id,slug,title,description,cover_url,sort_order').eq('slug', slug).maybeSingle();
    if (!album) return null;
    const { data: photos } = await db.from('photos').select('*').eq('album_id', album.id).order('sort_order').order('created_at');
    return { album: album as Album, photos: (photos as Photo[]) ?? [] };
  } catch (e) {
    console.error('[album]', e);
    return null;
  }
}

/** Every published album with its photos (for the image sitemap). */
export async function getAlbumsWithPhotos(): Promise<{ slug: string; title: string; photos: { url: string; alt: string; caption: string }[] }[]> {
  try {
    const db = publicClient();
    if (!db) return [];
    const { data, error } = await db.from('albums').select('slug,title,photos(url,alt,caption,sort_order)').order('sort_order');
    if (error) return [];
    return (data ?? []).map((a: any) => ({ slug: a.slug, title: a.title, photos: [...(a.photos ?? [])].sort((x: any, y: any) => x.sort_order - y.sort_order) }));
  } catch {
    return [];
  }
}
