// The one place the pages ask for what the site says. The files, with Ryan's changes on top, come from
// src/server/files.ts, which the middleware brings up to date at the start of every request.
import { SECTIONS } from '../../keystatic.config';
import { content } from '../server/files';
import { RESERVED } from '../server/shared';
import { stamp } from './dates';
import { BLOG_WORDS, FRONT_WORDS, fill, type BlogWords, type FrontWords } from './words';

const reader = async () => (await content()).reader;
export { SECTIONS };
export type SectionKey = (typeof SECTIONS)[number]['value'];

export const getWords = async () => fill<FrontWords>(FRONT_WORDS, (await (await reader()).singletons.words.read()) as any);
export const getBlogWords = async () => fill<BlogWords>(BLOG_WORDS, (await (await reader()).singletons.machine.read()) as any);

export async function getSite() {
  const s = await (await reader()).singletons.site.readOrThrow();
  const contactEmail = (s.contactEmail || '').trim();
  return { ...s, contactEmail };
}
export async function getHome() {
  return (await reader()).singletons.home.readOrThrow({ resolveLinkedFiles: true });
}

export async function getPages() {
  const all = await (await reader()).collections.pages.all({ resolveLinkedFiles: true });
  return all
    .filter(({ slug }) => {
      if (RESERVED.has(slug)) console.warn(`[content] The page address "${slug}" is used by the site itself. That page is skipped.`);
      return !RESERVED.has(slug);
    })
    .map(({ slug, entry }) => ({ slug, href: `/${slug}/`, ...entry, group: (entry.group || '').trim() }))
    .sort((a, b) => (a.order ?? 50) - (b.order ?? 50) || a.title.localeCompare(b.title));
}
export type Page = Awaited<ReturnType<typeof getPages>>[number];

export type MenuLink = { title: string; href: string; slug: string };
export type MenuItem = ({ kind: 'page' } & MenuLink) | { kind: 'group'; label: string; items: MenuLink[] };
/** Home first, then pages by their position. A group sits where its first page sits. */
export async function getMenu(): Promise<MenuItem[]> {
  const menu: MenuItem[] = [{ kind: 'page', title: (await getWords()).homeTab, href: '/', slug: '' }];
  for (const p of await getPages()) {
    const linkTo = { title: p.title, href: p.href, slug: p.slug };
    if (!p.group) { menu.push({ kind: 'page', ...linkTo }); continue; }
    const g = menu.find((m) => m.kind === 'group' && m.label.toLowerCase() === p.group.toLowerCase());
    if (g && g.kind === 'group') g.items.push(linkTo);
    else menu.push({ kind: 'group', label: p.group, items: [linkTo] });
  }
  return menu;
}

const sectionIndex = (s: string) => Math.max(0, SECTIONS.findIndex((x) => x.value === s));
export async function getRoles() {
  const all = await (await reader()).collections.roles.all();
  return all
    .map(({ slug, entry }) => ({ slug, ...entry }))
    .sort(
      (a, b) =>
        sectionIndex(a.section) - sectionIndex(b.section) ||
        (a.order ?? 1e6) - (b.order ?? 1e6) ||
        Number(b.current) - Number(a.current) ||
        stamp(b.start) - stamp(a.start) ||
        stamp(b.end) - stamp(a.end) ||
        a.title.localeCompare(b.title),
    );
}
export type Role = Awaited<ReturnType<typeof getRoles>>[number];
export const rolesForPage = async (slug: string) => (await getRoles()).filter((r) => r.page === slug);
export async function rolesBySection() {
  const [roles, words] = await Promise.all([getRoles(), getWords()]);
  return SECTIONS.map((s) => ({ value: s.value, label: words[s.value], roles: roles.filter((r) => r.section === s.value) })).filter((s) => s.roles.length);
}

export async function getAwards() {
  const all = await (await reader()).collections.awards.all();
  // newest first; undated awards go last, in name order
  return all.map(({ slug, entry }) => ({ slug, ...entry })).sort((a, b) => stamp(b.date) - stamp(a.date) || a.title.localeCompare(b.title));
}
export type Award = Awaited<ReturnType<typeof getAwards>>[number];

export const KINDS: Record<string, string> = { essay: 'Essay', article: 'Article', abstract: 'Conference abstract', paper: 'Paper' };
export async function getPublications() {
  const all = await (await reader()).collections.publications.all();
  return all.map(({ slug, entry }) => ({ slug, ...entry })).sort((a, b) => stamp(b.date) - stamp(a.date));
}
export type Publication = Awaited<ReturnType<typeof getPublications>>[number];

export async function getPosts() {
  const all = await (await reader()).collections.posts.all({ resolveLinkedFiles: true });
  return all
    .map(({ slug, entry }) => ({ slug, href: `/heaven/posts/${slug}/`, ...entry }))
    .filter((p) => !p.hidden)
    .sort((a, b) => stamp(b.date) - stamp(a.date) || a.title.localeCompare(b.title));
}
export type Post = Awaited<ReturnType<typeof getPosts>>[number];

export async function getLinks() {
  const all = await (await reader()).collections.links.all();
  const links = all.map(({ slug, entry }) => ({ slug, ...entry, category: (entry.category || 'Everything else').trim() }));
  return links.sort((a, b) => a.category.localeCompare(b.category) || a.title.localeCompare(b.title));
}
/** The link directory, shelf by shelf. Shelves and the links on them are in alphabetical order. */
export async function getShelves() {
  const shelves = new Map<string, Awaited<ReturnType<typeof getLinks>>>();
  for (const l of await getLinks()) shelves.set(l.category, [...(shelves.get(l.category) ?? []), l]);
  return [...shelves].map(([name, links]) => ({ name, links }));
}
export type LinkEntry = Awaited<ReturnType<typeof getLinks>>[number];

export async function getProfile() {
  const p = await (await reader()).singletons.profile.read();
  const rows = (p?.rows ?? []).map((r) => ({ label: (r.label || '').trim(), value: (r.value || '').trim() })).filter((r) => r.label && r.value);
  return { picture: p?.picture || null, pictureAlt: p?.pictureAlt || '', rows, about: (p?.about || '').trim() };
}

export async function getFinds() {
  const all = await (await reader()).collections.finds.all();
  return all.map(({ slug, entry }) => ({ slug, ...entry }));
}
