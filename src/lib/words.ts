// The small words of the site: headings, labels and captions that belong to no page's own text.
// Each row is [what the editor calls it, the usual words, 'long' for a bigger box, a hint]. The editor's two forms
// (keystatic.config.ts) are made from these tables; a box left empty goes back to the usual words.
type Row = readonly [label: string, usual: string, size?: '' | 'long', hint?: string];
type Groups = Record<string, { label: string; words: Record<string, Row> }>;

export const FRONT_WORDS = {
  every: { label: 'On every page', words: {
    homeTab: ['First tab in the menu', 'Home'],
    contact: ['Heading at the bottom', 'Contact'],
    creditsLink: ['Last link at the bottom', 'Credits'],
    door: ['Words by the blue box', '< heaven!'],
  } },
  home: { label: 'Home', words: {
    activities: ['Heading over the activities', 'Activities', '', 'Used only when those pages are in different menu groups. Otherwise the name of their group is shown.'],
    allWriting: ['Link under the latest writing', 'All writing'],
  } },
  lists: { label: 'Lists on the pages', words: {
    published: ['Heading over published pieces', 'Published'],
    roles: ['Heading over roles', 'Roles'],
  } },
  cv: { label: 'CV (the page and the PDF)', words: {
    cvLine: ['Line under your name', 'Curriculum vitae'],
    cvPdf: ['Link to the PDF', 'PDF'],
    education: ['Section', 'Education'],
    research: ['Section', 'Research'],
    clinical: ['Section', 'Clinical work'],
    service: ['Section', 'Advocacy and service'],
    writing: ['Section', 'Writing and editing'],
    teaching: ['Section', 'Teaching and campus work'],
    cvPublications: ['Section', 'Publications'],
    cvAwards: ['Section', 'Awards'],
    cvLanguages: ['Section', 'Languages'],
  } },
  figure1: { label: 'Research figure 1: gut to brain', words: {
    fig1Tag: ['Small line on top', 'Illustration, not data. Not to scale.'],
    fig1Caption: ['Caption', 'One proposed route by which a gut bacterium might signal to the brain. Stops 1 to 5 follow steps reported in published studies. The dashed line to stop 6 is an open question.', 'long'],
    stop1: ['Stop 1, name', 'The bacterium'], stop1Text: ['Stop 1, text', '*Roseburia intestinalis* lives in the human colon and ferments dietary fibre.', 'long', 'Put *stars* around a species name to set it in italics.'],
    stop2: ['Stop 2, name', 'What it makes'], stop2Text: ['Stop 2, text', 'One product is butyrate, a short-chain fatty acid.', 'long'],
    stop3: ['Stop 3, name', 'The cell it reaches'], stop3Text: ['Stop 3, text', 'In cell and animal studies, such fatty acids prompt L cells of the gut lining to release the hormone GLP-1.', 'long'],
    stop4: ['Stop 4, name', 'The receptor'], stop4Text: ['Stop 4, text', 'GLP-1 lasts only minutes in blood, so it is thought to act close by, on GLP-1 receptors of vagal nerve endings.', 'long'],
    stop5: ['Stop 5, name', 'The path to the brain'], stop5Text: ['Stop 5, text', 'The vagus nerve carries signals from the gut to the brainstem.', 'long'],
    stop6: ['Stop 6, name', 'Pain and mood'], stop6Text: ['Stop 6, text', 'An open question. GLP-1 receptor drugs have eased pain in animal studies and modestly lowered depression scores in some trials. Whether this bacterium acts by this route in chronic pain with depression is not known.', 'long'],
  } },
  figure2: { label: 'Research figure 2: brain waves', words: {
    fig2Tag: ['Small line on top', 'Illustration. Generated signal, not a recording.'],
    fig2Caption: ['Caption', 'A brain-wave trace and the five frequency bands it is conventionally divided into. The trace is generated: it is the sum of the five bands and a little noise, all drawn at one vertical scale. Band limits follow clinical convention and differ slightly between authors.', 'long'],
  } },
  figure3: { label: 'Research figure 3: sweet taste', words: {
    fig3Tag: ['Small line on top', 'Illustration. Generated response, illustrative units.'],
    fig3Caption: ['Caption', 'The human sweet-taste receptor is a pair of proteins, T1R2 and T1R3. Many sweet molecules bind between the lobes of T1R2. Lactisole lodges among the membrane-spanning helices of T1R3 and makes the receptor respond less. Lactisole is counted in multiples of the amount that halves the response; the curve is a textbook one, not a measurement.', 'long'],
  } },
  credits: { label: 'Credits page', words: {
    creditsTitle: ['Title', 'Credits'],
    creditsSub: ['Line under the title', 'What this site is made of, and who made it.'],
    creditsPictures: ['Heading over the photographs', 'Photographs'],
    creditsPicturesText: ['Text under it', "The photographs on the pages are stand-ins until Ryan's own replace them.", 'long'],
    creditsForest: ['Heading over the forest', 'The forest'],
    creditsForestText: ['Text under it', 'The trees are points: scanned and modelled plants, sampled and re-coloured for this site, and drawn in the browser with three.js (MIT licence).', 'long'],
  } },
  missing: { label: 'Page not found', words: {
    lost: ['What it says', 'There is no page at this address.'],
    lostLink: ['Link back', 'Home'],
  } },
} as const satisfies Groups;

export const BLOG_WORDS = {
  machine: { label: 'The machine', words: {
    name: ['Its name', 'heaven!', '', 'Keep it short: it has to fit the nameplate.'],
    keyPosts: ['Key 1', 'Posts', '', 'The six keys are small. One short word fits best.'],
    keyLinks: ['Key 2', 'Links'],
    keyProfile: ['Key 3', 'Profile'],
    keyGuestbook: ['Key 4', 'Guest book'],
    keyArchive: ['Key 5', 'Archive'],
    keyMusic: ['Key 6', 'Music'],
    mystery: ['Link that goes somewhere else each time', 'do not press'],
  } },
  headings: { label: 'Headings', words: {
    earlier: ['Over older posts', 'Earlier'],
    links: ['Links page', 'Links'],
    newsletter: ['Link to your newsletter', 'Newsletter', '', 'Shown once a newsletter address is filled in under "Name, contact and settings".'],
    substack: ['Link to your Substack', 'Essays on Substack', '', 'Shown once a Substack address is filled in there.'],
    profile: ['Profile page', 'Profile'],
    guestbook: ['Guest book page', 'Guest book'],
    guestbookNote: ['Line under it', 'entries appear here after the owner has read them'],
    archive: ['Archive page', 'Archive'],
    music: ['Music page', 'Music'],
    whoMade: ['Over the music credits', 'Who made these'],
    credits: ['Credits page', 'Credits'],
    creditsText: ['Text on the credits page', 'This machine was assembled from parts. Some were made for it; most were found, and belong to the people who made them. Each one is listed here with where it came from. If something of yours is here and you would like it gone, say so and it goes.', 'long'],
  } },
  ends: { label: 'Last lines', words: {
    noPosts: ['When there are no posts', 'no posts on this tape yet.'],
    endPost: ['After a post', 'end of post'],
    endLinks: ['After the links', 'end of directory. every link leaves this machine.'],
    endProfile: ['After the profile', 'end of profile.'],
    endProfileLink: ['Link after the profile', 'the long version is at the front'],
    endArchive: ['After the archive', 'end of archive'],
    endMusic: ['After the music', 'end of tape list.'],
  } },
  windows: { label: 'Little windows', words: {
    notepadTitle: ['Notepad: title', 'heaven.txt - Notepad'],
    notepad: ['Notepad: text', 'six keys. one screen.\nENTER reads on.\nsnd stops the clicks.\nEXIT is the way out. always.\nthe rest is decoration.', 'long'],
    urgent: ['Urgent: message', '1 urgent message is waiting.'],
    urgentRead: ['Urgent: first button', 'Read it'],
    urgentReply: ['Urgent: what it then says', 'The message reads:\n\n"Nothing is urgent."', 'long'],
    urgentLater: ['Urgent: second button', 'Later'],
    urgentLaterReply: ['Urgent: what it then says', 'It will still be urgent later.\nThat is how urgent works.', 'long'],
    netscape: ['Netscape: message', 'This page is best viewed with Netscape Navigator 4.0.\n\nDownload it now? (12 MB, about 56 minutes at 28.8 kbps)', 'long'],
    netscapeYes: ['Netscape: after Yes', 'Download complete.\nNothing was downloaded.', 'long'],
    netscapeNo: ['Netscape: after No', 'Understood. The page will be viewed with whatever you have.', 'long'],
  } },
} as const satisfies Groups;

type KeysOf<G extends Groups> = { [K in keyof G]: keyof G[K]['words'] }[keyof G];
export type FrontWords = Record<KeysOf<typeof FRONT_WORDS>, string>;
export type BlogWords = Record<KeysOf<typeof BLOG_WORDS>, string>;
/** The saved words, with the usual ones wherever a box is empty. */
export function fill<W>(groups: Groups, saved: Record<string, Record<string, unknown>> | null | undefined): W {
  const out: Record<string, string> = {};
  for (const [g, { words }] of Object.entries(groups)) for (const [key, [, usual]] of Object.entries(words)) {
    const mine = saved?.[g]?.[key];
    out[key] = typeof mine === 'string' && mine.trim() ? mine.trim() : usual;
  }
  return out as W;
}
