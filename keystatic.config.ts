import { config, fields, collection, singleton } from '@keystatic/core';
import { block, wrapper } from '@keystatic/core/content-components';
import gifShelf from './src/heaven/gifs.json';
import stickerShelf from './src/heaven/stickers.json';
import buttonShelf from './src/heaven/buttons.json';
import { BLOG_WORDS, FRONT_WORDS } from './src/lib/words';

/** A form made from one of the word tables in src/lib/words.ts: one box per word, grouped, already filled in. */
const wordForm = (groups: Record<string, { label: string; words: Record<string, readonly [string, string, string?, string?]> }>) =>
  Object.fromEntries(Object.entries(groups).map(([key, group]) => [key, fields.object(
    Object.fromEntries(Object.entries(group.words).map(([word, [label, usual, size, hint]]) => [word, fields.text({ label, defaultValue: usual, multiline: size === 'long', description: hint })])),
    { label: group.label },
  )]));

const when = (label: string, description?: string) =>
  fields.text({
    label,
    description: description ?? 'A year, or a year and a month: 2026 or 2026-05. Leave empty if it does not apply.',
    validation: { pattern: { regex: /^$|^\d{4}(-(0[1-9]|1[0-2]))?$/, message: 'Write 2026 or 2026-05' } },
  });
const note = fields.text({ label: 'Private note', description: 'Never shown on the site. For reminders and open questions.', multiline: true });

export const SECTIONS = [
  { label: 'Education', value: 'education' },
  { label: 'Research', value: 'research' },
  { label: 'Clinical work', value: 'clinical' },
  { label: 'Advocacy and service', value: 'service' },
  { label: 'Writing and editing', value: 'writing' },
  { label: 'Teaching and campus work', value: 'teaching' },
] as const;

/** The old web GIFs a post can use. The list is made by scripts/heaven/shelf.py. */
export const GIFS = Object.keys(gifShelf);
/** A shelf as choices for the editor: "None" first, then every name with its dashes as spaces. */
const fromShelf = (names: string[], none: string) => [{ label: none, value: 'none' }, ...names.map((n) => ({ label: n.replace(/-/g, ' '), value: n }))];

// The editor talks to this site's own server (src/pages/api/keystatic), which keeps every change in the database.
// 'local' is the editor's name for "no GitHub"; see src/server/files.ts for where things really go.
export default config({
  storage: { kind: 'local' },
  ui: {
    brand: { name: "Ryan's site" },
    navigation: {
      'The blog': ['posts', 'links', 'profile', 'machine'],
      'The main pages': ['home', 'pages', 'roles', 'awards', 'publications', 'words'],
      'Settings': ['site', 'finds'],
    },
  },
  singletons: {
    site: singleton({
      label: 'Name, contact and settings',
      path: 'content/site',
      format: { data: 'yaml' },
      schema: {
        name: fields.text({ label: 'Name', validation: { isRequired: true } }),
        description: fields.text({ label: 'One sentence about the site', description: 'Search engines show this under the site name.', multiline: true }),
        contactEmail: fields.text({ label: 'Contact email', description: 'Shown at the bottom of every page. Leave empty to show no email.' }),
        linkedin: fields.url({ label: 'LinkedIn address' }),
        moreLinks: fields.array(
          fields.object({ label: fields.text({ label: 'Label' }), url: fields.url({ label: 'Address' }) }),
          { label: 'More contact links', itemLabel: (p) => p.fields.label.value || 'Link' },
        ),
        newsletterUrl: fields.url({ label: 'Newsletter address', description: 'The blog shows a newsletter link only when this is filled in.' }),
        substackUrl: fields.url({ label: 'Substack address', description: 'The blog shows a Substack link only when this is filled in.' }),
        languages: fields.text({ label: 'Languages', description: 'Shown on the CV.' }),
        guestbookOpen: fields.checkbox({ label: 'Guest book accepts new entries', defaultValue: true }),
      },
    }),
    home: singleton({
      label: 'Home page',
      path: 'content/home',
      format: { contentField: 'bio' },
      schema: {
        tagline: fields.text({ label: 'Line under the name' }),
        bio: fields.markdoc({ label: 'Bio', options: { image: false, table: false, heading: false, codeBlock: false, divider: false } }),
        headshot: fields.image({ label: 'Headshot', directory: 'public/images/home', publicPath: '/images/home/' }),
        headshotAlt: fields.text({ label: 'Headshot, described in words', description: 'For people who cannot see the picture.' }),
        panels: fields.array(fields.relationship({ label: 'Page', collection: 'pages' }), {
          label: 'Pages shown with a picture',
          description: 'In this order. Four fit best.',
          itemLabel: (p) => p.value || 'Choose a page',
        }),
        writingCount: fields.integer({ label: 'How many latest pieces of writing to show', defaultValue: 2 }),
      },
    }),
    words: singleton({
      label: 'Headings and small words (front)',
      path: 'content/words',
      format: { data: 'yaml' },
      schema: wordForm(FRONT_WORDS),
    }),
    machine: singleton({
      label: 'Headings and small words (blog)',
      path: 'content/machine',
      format: { data: 'yaml' },
      schema: wordForm(BLOG_WORDS),
    }),
    profile: singleton({
      label: 'Blog profile',
      path: 'content/profile',
      format: { data: 'yaml' },
      schema: {
        picture: fields.image({ label: 'Picture', description: 'Small and square works best. Leave empty to show an empty frame.', directory: 'public/heaven/profile', publicPath: '/heaven/profile/' }),
        pictureAlt: fields.text({ label: 'The picture, described in words' }),
        rows: fields.array(
          fields.object({ label: fields.text({ label: 'Label' }), value: fields.text({ label: 'What it says', multiline: true }) }),
          { label: 'Lines', description: 'Each line is a label and what it says. A line with nothing in it is not shown.', itemLabel: (p) => p.fields.label.value || 'Line' },
        ),
        about: fields.text({ label: 'About', description: 'A few sentences under the lines. Leave empty to show nothing.', multiline: true }),
        note,
      },
    }),
  },
  collections: {
    pages: collection({
      label: 'Pages (tabs)',
      slugField: 'title',
      path: 'content/pages/*',
      format: { contentField: 'body' },
      entryLayout: 'content',
      columns: ['group', 'order'],
      schema: {
        title: fields.slug({ name: { label: 'Title', description: 'The name of the tab in the menu.' }, slug: { label: 'Address', description: 'The end of the page address, for example "music" gives /music/.' } }),
        group: fields.text({ label: 'Menu group', description: 'Pages with the same group name sit together in the menu under that name, for example Work. Leave empty for a tab of its own.' }),
        order: fields.integer({ label: 'Position in the menu', description: 'Lower numbers come first.', defaultValue: 50 }),
        summary: fields.text({ label: 'One or two sentences', description: 'Shown next to the picture when this page is an activity panel on Home, and to search engines.', multiline: true }),
        picture: fields.object(
          {
            image: fields.image({ label: 'Picture', directory: 'public/images/pages', publicPath: '/images/pages/' }),
            alt: fields.text({ label: 'The picture, described in words' }),
            credit: fields.text({ label: 'Credit', description: 'Who took it, and the license if it is not yours. Shown small under the picture.' }),
            standIn: fields.checkbox({ label: 'This is a stand-in until I have my own picture', defaultValue: false }),
          },
          { label: 'Picture' },
        ),
        template: fields.select({
          label: 'Kind of page',
          description: 'A text page shows the picture, the text, then any roles filed under it. The other two add lists that fill themselves in.',
          options: [
            { label: 'Text page', value: 'text' },
            { label: 'Writing: text, then every publication', value: 'writing' },
            { label: 'CV: every role, award and publication', value: 'cv' },
          ],
          defaultValue: 'text',
        }),
        body: fields.markdoc({
          label: 'Text',
          options: { table: false, codeBlock: false, image: { directory: 'public/images/pages', publicPath: '/images/pages/' } },
          components: {
            figure: block({
              label: 'Research figure',
              description: 'One of the three interactive illustrations.',
              schema: {
                name: fields.select({
                  label: 'Which figure',
                  options: [
                    { label: 'Gut to brain', value: 'gut-brain' },
                    { label: 'EEG frequency bands', value: 'eeg' },
                    { label: 'Sweet taste and lactisole', value: 'taste' },
                  ],
                  defaultValue: 'gut-brain',
                }),
              },
            }),
          },
        }),
      },
    }),
    roles: collection({
      label: 'Roles',
      slugField: 'title',
      path: 'content/roles/*',
      format: { data: 'yaml' },
      columns: ['place', 'section', 'start'],
      schema: {
        title: fields.slug({ name: { label: 'Title', description: 'What you were: Research Technician, EMT, Co-founder.' }, slug: { label: 'Short name', description: 'Only used to tell entries apart. Change it if two roles have the same title.' } }),
        place: fields.text({ label: 'Place', description: 'Where: the lab, organization or school.' }),
        section: fields.select({ label: 'CV section', options: [...SECTIONS], defaultValue: 'research' }),
        page: fields.relationship({ label: 'Also list on this page', description: 'For example Research. Leave empty to show it only on the CV.', collection: 'pages' }),
        start: when('Started'),
        end: when('Ended'),
        current: fields.checkbox({ label: 'Still doing this', defaultValue: false }),
        description: fields.text({ label: 'Description', description: 'One or two plain sentences. Put *stars* around a species name to set it in italics.', multiline: true }),
        order: fields.integer({ label: 'Order within its section', description: 'Optional. Lower numbers come first. Without it, current roles come first, then the newest.' }),
        note,
      },
    }),
    awards: collection({
      label: 'Awards',
      slugField: 'title',
      path: 'content/awards/*',
      format: { data: 'yaml' },
      columns: ['place', 'date'],
      schema: {
        title: fields.slug({ name: { label: 'Award' }, slug: { label: 'Short name' } }),
        place: fields.text({ label: 'Given by' }),
        date: when('When'),
        description: fields.text({ label: 'Description', multiline: true }),
        url: fields.url({ label: 'Link', description: 'Optional: an announcement page.' }),
        note,
      },
    }),
    publications: collection({
      label: 'Publications',
      slugField: 'title',
      path: 'content/publications/*',
      format: { data: 'yaml' },
      columns: ['venue', 'date'],
      schema: {
        title: fields.slug({ name: { label: 'Title' }, slug: { label: 'Short name' } }),
        venue: fields.text({ label: 'Where it ran' }),
        kind: fields.select({
          label: 'Kind',
          options: [
            { label: 'Essay or op-ed', value: 'essay' },
            { label: 'Article', value: 'article' },
            { label: 'Conference abstract', value: 'abstract' },
            { label: 'Paper', value: 'paper' },
          ],
          defaultValue: 'article',
        }),
        date: fields.date({ label: 'Date', description: 'Used to put the newest first.', validation: { isRequired: true } }),
        dateLabel: fields.text({ label: 'Date as printed', description: 'Optional. Shown in place of the date, for example "Spring 2025".' }),
        authors: fields.text({ label: 'Authors', description: 'Only when there are several.' }),
        details: fields.text({ label: 'Details', description: 'Volume, issue, pages, abstract number.' }),
        url: fields.url({ label: 'Link to where it ran' }),
        note,
      },
    }),
    posts: collection({
      label: 'Blog posts',
      slugField: 'title',
      path: 'content/posts/*',
      format: { contentField: 'body' },
      entryLayout: 'content',
      columns: ['date', 'mood'],
      schema: {
        title: fields.slug({ name: { label: 'Title' }, slug: { label: 'Address' } }),
        date: fields.date({ label: 'Date', description: 'Starts as today. A post is marked "new" for thirty days.', defaultValue: { kind: 'today' }, validation: { isRequired: true } }),
        mood: fields.text({ label: 'Mood' }),
        song: fields.text({ label: 'Song', description: 'What is playing.' }),
        isDemo: fields.ignored(),                              // only the demo post that came with the site has it
        hidden: fields.checkbox({ label: 'Hide this post', defaultValue: false }),
        body: fields.markdoc({
          label: 'Post',
          options: { image: { directory: 'public/heaven/photos', publicPath: '/heaven/photos/' } },
          components: {
            sticker: block({
              label: 'Sticker',
              description: 'A cut-out picture stuck onto the post.',
              schema: {
                shelf: fields.select({ label: 'From the shelf', description: 'Six stickers come with the site.', options: fromShelf(Object.keys(stickerShelf), 'None: I am adding my own below'), defaultValue: 'chrome-star' }),
                image: fields.image({ label: 'Or your own picture', description: 'A picture with a see-through background works best. It is used in place of the shelf sticker.', directory: 'public/heaven/stickers', publicPath: '/heaven/stickers/' }),
                alt: fields.text({ label: 'The picture, described in words', description: 'Shelf stickers already have a description. Fill this in for your own picture.' }),
                size: fields.select({ label: 'Size', options: [{ label: 'Small', value: 'small' }, { label: 'Medium', value: 'medium' }, { label: 'Large', value: 'large' }], defaultValue: 'medium' }),
                side: fields.select({ label: 'Where', options: [{ label: 'Left, text wraps', value: 'left' }, { label: 'Right, text wraps', value: 'right' }, { label: 'On its own line', value: 'center' }], defaultValue: 'right' }),
                tilt: fields.integer({ label: 'Tilt in degrees', description: 'Between -20 and 20.', defaultValue: -4 }),
              },
            }),
            photo: block({
              label: 'Photo',
              description: 'A photograph with the flash-camera look.',
              schema: {
                image: fields.image({ label: 'Photo', directory: 'public/heaven/photos', publicPath: '/heaven/photos/' }),
                alt: fields.text({ label: 'The photo, described in words' }),
                caption: fields.text({ label: 'Caption' }),
                look: fields.select({ label: 'Look', options: [{ label: 'Direct flash', value: 'flash' }, { label: 'Cyan cast', value: 'cyan' }, { label: 'As it is', value: 'plain' }], defaultValue: 'flash' }),
              },
            }),
            gif: block({
              label: 'Old web GIF',
              description: 'A small animation from the shelf.',
              schema: {
                name: fields.select({ label: 'Which one', options: GIFS.map((g) => ({ label: g.replace(/-/g, ' '), value: g })), defaultValue: 'new' }),
                side: fields.select({ label: 'Where', options: [{ label: 'On its own line, in the middle', value: 'center' }, { label: 'On its own line, at the left', value: 'inline' }, { label: 'Left, text wraps', value: 'left' }, { label: 'Right, text wraps', value: 'right' }], defaultValue: 'center' }),
              },
            }),
            marquee: block({
              label: 'Scrolling text',
              schema: {
                text: fields.text({ label: 'Text', validation: { isRequired: true } }),
                speed: fields.select({ label: 'Speed', options: [{ label: 'Slow', value: 'slow' }, { label: 'Medium', value: 'medium' }, { label: 'Fast', value: 'fast' }], defaultValue: 'medium' }),
                direction: fields.select({ label: 'Direction', options: [{ label: 'Right to left', value: 'left' }, { label: 'Left to right', value: 'right' }], defaultValue: 'left' }),
              },
            }),
            popup: block({
              label: 'Pop-up window',
              description: 'A small window that opens on top of the post when the reader presses its button.',
              schema: {
                button: fields.text({ label: 'Words on the button that opens it', defaultValue: 'open me' }),
                title: fields.text({ label: 'Window title' }),
                text: fields.text({ label: 'What the window says', multiline: true }),
                image: fields.image({ label: 'Picture in the window', directory: 'public/heaven/popups', publicPath: '/heaven/popups/' }),
                look: fields.select({ label: 'Look', options: [{ label: 'Windows 98', value: '98' }, { label: 'Windows XP', value: 'xp' }], defaultValue: 'xp' }),
              },
            }),
            dialog: block({
              label: 'Dialog that talks back',
              description: 'An error or question box. Each answer can get its own reply.',
              schema: {
                kind: fields.select({ label: 'Kind', options: [{ label: 'Error', value: 'error' }, { label: 'Warning', value: 'warning' }, { label: 'Question', value: 'question' }, { label: 'Information', value: 'info' }], defaultValue: 'error' }),
                title: fields.text({ label: 'Title bar' }),
                message: fields.text({ label: 'Message', multiline: true }),
                yes: fields.text({ label: 'First button', defaultValue: 'OK' }),
                yesReply: fields.text({ label: 'What it says after the first button' }),
                no: fields.text({ label: 'Second button', description: 'Leave empty for one button.' }),
                noReply: fields.text({ label: 'What it says after the second button' }),
              },
            }),
            button88: block({
              label: 'Small web button (88 x 31)',
              schema: {
                shelf: fields.select({ label: 'From the shelf', description: 'Old web buttons that come with the site.', options: fromShelf(Object.keys(buttonShelf), 'None: I am adding my own below'), defaultValue: 'best-viewed-with-eyes' }),
                image: fields.image({ label: 'Or your own button', description: '88 by 31 pixels. It is used in place of the shelf button.', directory: 'public/heaven/mybuttons', publicPath: '/heaven/mybuttons/' }),
                alt: fields.text({ label: 'What it says', description: 'Shelf buttons already have this. Fill it in for your own button.' }),
                url: fields.url({ label: 'Where it goes' }),
              },
            }),
            rainbow: wrapper({ label: 'Rainbow text', description: 'Whatever is inside is written in rainbow colors.', schema: {} }),
          },
        }),
      },
    }),
    links: collection({
      label: 'Blog links',
      slugField: 'title',
      path: 'content/links/*',
      format: { data: 'yaml' },
      columns: ['category', 'added'],
      schema: {
        title: fields.slug({ name: { label: 'Name of the link' }, slug: { label: 'Short name' } }),
        url: fields.url({ label: 'Address', validation: { isRequired: true } }),
        category: fields.text({ label: 'Shelf', description: 'Links on the same shelf are listed together.' }),
        blurb: fields.text({ label: 'A few words about it' }),
        button: fields.image({ label: 'Small button (88 x 31)', directory: 'public/heaven/linkbuttons', publicPath: '/heaven/linkbuttons/' }),
        added: fields.date({ label: 'Added on', description: 'Starts as today. A link is marked "new" for thirty days. Clear it for no mark.', defaultValue: { kind: 'today' } }),
        note,
      },
    }),
    finds: collection({
      label: 'Finds in the forest',
      slugField: 'object',
      path: 'content/finds/*',
      format: { data: 'yaml' },
      schema: {
        object: fields.slug({ name: { label: 'Object' }, slug: { label: 'Short name', description: 'Do not change: the forest uses it to find the object.' } }),
        line: fields.text({ label: 'One line from you', description: 'Shown when someone finds the object. Leave empty and it stays only an object.', multiline: true }),
        photo: fields.image({ label: 'Or one photo', directory: 'public/images/finds', publicPath: '/images/finds/' }),
        photoAlt: fields.text({ label: 'The photo, described in words' }),
      },
    }),
  },
});
