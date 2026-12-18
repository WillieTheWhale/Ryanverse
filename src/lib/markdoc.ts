// What the text of a page or post may contain, beyond ordinary paragraphs, links and lists.
// The editor (keystatic.config.ts) offers the same blocks; keep the two in step.
import Markdoc, { type Config, type Node, type RenderableTreeNode, type Schema } from '@markdoc/markdoc';
const { Tag } = Markdoc;

const str = (required = false) => ({ type: String, required });
const heading = (min: number): Schema => ({
  children: ['inline'],
  attributes: { level: { type: Number, required: true, default: 2 } },
  transform(node: Node, config: Config) {
    const level = Math.min(Math.max(node.attributes.level, min), 4);
    const children = node.transformChildren(config);
    const text = children.filter((c) => typeof c === 'string').join(' ');
    const id = text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    return new Tag(`h${level}`, id ? { id } : {}, children);
  },
});
const link: Schema = {
  render: 'a',
  children: ['strong', 'em', 's', 'code', 'text', 'tag', 'image'],
  attributes: { href: { type: String, required: true }, title: { type: String } },
};
const image: Schema = { render: 'Pic', children: [], attributes: { src: str(true), alt: str(), title: str() } };

/** The quiet half. */
export const frontConfig: Config = {
  nodes: { heading: heading(2), link, image },
  tags: {
    figure: { render: 'Figure', selfClosing: true, attributes: { name: str(true) } },
  },
};

/** The loud half. Each tag is drawn by a component of the same name in src/heaven/blocks/. */
export const heavenConfig: Config = {
  nodes: { heading: heading(3), link, image: { ...image, render: 'Photo' } },
  tags: {
    sticker: { render: 'Sticker', selfClosing: true, attributes: { shelf: str(), image: str(), alt: str(), size: { type: String, default: 'medium', matches: ['small', 'medium', 'large'] }, side: { type: String, default: 'right', matches: ['left', 'right', 'center'] }, tilt: { type: Number, default: -4 } } },
    photo: { render: 'Photo', selfClosing: true, attributes: { image: str(), alt: str(), caption: str(), look: { type: String, default: 'flash', matches: ['flash', 'cyan', 'plain'] } } },
    gif: { render: 'Gif', selfClosing: true, attributes: { name: str(true), side: { type: String, default: 'center', matches: ['inline', 'left', 'right', 'center'] } } },
    marquee: { render: 'Marquee', selfClosing: true, attributes: { text: str(true), speed: { type: String, default: 'medium', matches: ['slow', 'medium', 'fast'] }, direction: { type: String, default: 'left', matches: ['left', 'right'] } } },
    popup: { render: 'Popup', selfClosing: true, attributes: { button: { type: String, default: 'open me' }, title: str(), text: str(), image: str(), look: { type: String, default: 'xp', matches: ['98', 'xp'] } } },
    dialog: { render: 'Dialog', selfClosing: true, attributes: { kind: { type: String, default: 'error', matches: ['error', 'warning', 'question', 'info'] }, title: str(), message: str(), yes: { type: String, default: 'OK' }, yesReply: str(), no: str(), noReply: str() } },
    button88: { render: 'Button88', selfClosing: true, attributes: { shelf: str(), image: str(), alt: str(), url: str() } },
    rainbow: { render: 'Rainbow', attributes: {} },
  },
};

export function transform(node: Node, config: Config): RenderableTreeNode {
  return Markdoc.transform(node, config);
}
/** Problems in a text, as plain sentences (shown while developing). */
export function problems(node: Node, config: Config): string[] {
  return Markdoc.validate(node, config).filter((e) => e.error.level === 'error' || e.error.level === 'critical').map((e) => e.error.message);
}
/** Plain text with *stars* turned into italics. Returns safe HTML. */
export function inlineEm(text: string | null | undefined): string {
  const esc = (text ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return esc.replace(/\*([^*\n]+)\*/g, '<em>$1</em>');
}
/** The same text with the stars removed, for places that cannot show italics. */
export const plain = (text: string | null | undefined) => (text ?? '').replace(/\*([^*\n]+)\*/g, '$1');
