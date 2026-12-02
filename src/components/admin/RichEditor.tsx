import { useEffect, useRef, useState } from 'preact/hooks';
import { Editor } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import Image from '@tiptap/extension-image';
import { Placeholder } from '@tiptap/extensions';
import { Markdown } from '@tiptap/markdown';
import { pickMedia } from './Media';

/**
 * Block editor for blog posts (TipTap). Reads and writes Markdown, so posts are stored
 * exactly as before and rendered by the site's safe Markdown renderer.
 * The editor owns its content while mounted; the parent remounts it (new `key`) to load
 * different content, e.g. after restoring an older version.
 */
export default function RichEditor({ value, onChange }: { value: string; onChange: (md: string) => void }) {
  const host = useRef<HTMLDivElement>(null);
  const editor = useRef<Editor | null>(null);
  const [, force] = useState(0);
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');

  useEffect(() => {
    const ed = new Editor({
      element: host.current!,
      extensions: [
        StarterKit.configure({ heading: { levels: [2, 3, 4] }, link: { openOnClick: false, autolink: true, HTMLAttributes: { rel: 'noopener' } } }),
        Image.configure({ inline: false }),
        Placeholder.configure({ placeholder: 'Start writing… Type "## " for a heading, "- " for a list, "> " for a quote.' }),
        Markdown,
      ],
      content: value,
      contentType: 'markdown',
      editorProps: { attributes: { class: 'prose adm-rich', 'aria-label': 'Post content', role: 'textbox', 'aria-multiline': 'true' } },
      onUpdate: ({ editor: e }) => {
        onChange(e.getMarkdown());
      },
      onSelectionUpdate: () => force((n) => n + 1),
      onTransaction: () => force((n) => n + 1),
    });
    editor.current = ed;
    return () => ed.destroy();
  }, []);

  const ed = editor.current;
  const btn = (label: string, title: string, active: boolean, run: () => void) => (
    <button type="button" title={title} aria-label={title} aria-pressed={active} class={active ? 'on' : ''} onMouseDown={(e) => e.preventDefault()} onClick={run}>{label}</button>
  );
  const chain = () => ed!.chain().focus();

  function applyLink() {
    const url = linkUrl.trim();
    if (!url) chain().extendMarkRange('link').unsetLink().run();
    else chain().extendMarkRange('link').setLink({ href: /^(https?:|mailto:|\/|#)/i.test(url) ? url : `https://${url}` }).run();
    setLinkOpen(false);
  }

  return (
    <div class="adm-rich-wrap">
      {ed && (
        <div class="adm-rte" role="toolbar" aria-label="Formatting">
          {btn('H2', 'Heading', ed.isActive('heading', { level: 2 }), () => chain().toggleHeading({ level: 2 }).run())}
          {btn('H3', 'Subheading', ed.isActive('heading', { level: 3 }), () => chain().toggleHeading({ level: 3 }).run())}
          {btn('B', 'Bold (Ctrl+B)', ed.isActive('bold'), () => chain().toggleBold().run())}
          {btn('I', 'Italic (Ctrl+I)', ed.isActive('italic'), () => chain().toggleItalic().run())}
          {btn('S', 'Strikethrough', ed.isActive('strike'), () => chain().toggleStrike().run())}
          {btn('</>', 'Inline code', ed.isActive('code'), () => chain().toggleCode().run())}
          {btn('• List', 'Bullet list', ed.isActive('bulletList'), () => chain().toggleBulletList().run())}
          {btn('1. List', 'Numbered list', ed.isActive('orderedList'), () => chain().toggleOrderedList().run())}
          {btn('❝', 'Quote', ed.isActive('blockquote'), () => chain().toggleBlockquote().run())}
          {btn('{ }', 'Code block', ed.isActive('codeBlock'), () => chain().toggleCodeBlock().run())}
          {btn('Link', 'Add or edit link', ed.isActive('link'), () => { setLinkUrl(ed.getAttributes('link').href ?? ''); setLinkOpen(true); })}
          {btn('Image', 'Insert image', false, () => pickMedia((src) => {
            const alt = prompt('Describe the image for screen readers and Google (alt text):', '') ?? '';
            chain().setImage({ src, alt }).run();
          }))}
          {btn('―', 'Divider', false, () => chain().setHorizontalRule().run())}
          {btn('↶', 'Undo (Ctrl+Z)', false, () => chain().undo().run())}
          {btn('↷', 'Redo (Ctrl+Shift+Z)', false, () => chain().redo().run())}
        </div>
      )}
      {linkOpen && (
        <div class="adm-linkbar">
          <input class="adm-input" type="url" placeholder="https://… or /page (blank removes the link)" value={linkUrl} autoFocus
            onInput={(e) => setLinkUrl(e.currentTarget.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); applyLink(); } if (e.key === 'Escape') setLinkOpen(false); }} />
          <button type="button" class="adm-btn sm primary" onClick={applyLink}>Apply</button>
          <button type="button" class="adm-btn sm" onClick={() => setLinkOpen(false)}>Cancel</button>
        </div>
      )}
      <div ref={host} class="adm-rich-host" />
    </div>
  );
}
