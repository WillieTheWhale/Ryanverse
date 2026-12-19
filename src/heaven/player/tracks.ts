// The tracks in the machine's player, in playing order.
//
// Every fact here comes from assets/source/back/audio/manifest.jsonl (file, length, licence, source) and
// from the tags of the files themselves (title, artist, album, year). The licence of each album was read
// again from the Internet Archive's own record on 19 December 2026.
//
// All eight are Creative Commons recordings that may be played on a personal, non-commercial site if the
// artist is named. Three of them (NC-ND) may only be offered whole and unaltered: do not trim them, mix
// them or cut them to pictures. Two (marked `changed`) were shortened by the gatherer, which their licence
// allows as long as it is said. The files in public/heaven/audio/ are copies of the gathered files, untouched.

export interface Track {
  title: string;
  artist: string;
  album: string;
  /** Year of release. Left out where the release does not state one. */
  year?: number;
  /** Where the site serves the file. */
  file: string;
  /** Length in whole seconds, measured from the file and rounded down, the way players show it. */
  seconds: number;
  /** Short name of the licence, and where its text is. */
  licence: string;
  licenceUrl: string;
  /** The page the recording was taken from. */
  source: string;
  /** What differs from the published recording, if anything. */
  changed?: string;
}

const at = (name: string) => `/heaven/audio/${name}.mp3`;
const ia = (item: string) => `https://archive.org/details/${item}`;
const cc = (path: string) => `https://creativecommons.org/licenses/${path}/`;

export const tracks: Track[] = [
  { title: 'Shifting Light', artist: 'mystified', album: 'Ghostly Radiance', year: 2009, file: at('mystified-shifting-light'), seconds: 205,
    licence: 'CC BY 3.0 US', licenceUrl: cc('by/3.0/us'), source: ia('ghostly_radiance') },
  { title: 'Back To The Cloud Factory', artist: 'The Ghost Between The Strings', album: 'Ghostly Radiance', year: 2009, file: at('ghost-between-strings-back-to-the-cloud-factory'), seconds: 240,
    licence: 'CC BY 3.0 US', licenceUrl: cc('by/3.0/us'), source: ia('ghostly_radiance'), changed: 'shortened to 4:00 with a fade' },
  { title: 'Simplon', artist: 'Seetyca & Thom Yeesland', album: 'Wallis E.P.', year: 2008, file: at('seetyca-yeesland-simplon'), seconds: 240,
    licence: 'CC BY 3.0 US', licenceUrl: cc('by/3.0/us'), source: ia('Wallis'), changed: 'shortened to 4:00 with a fade' },
  { title: 'Lepidoptera', artist: 'Epoq', album: 'kahvi037', file: at('epoq-lepidoptera'), seconds: 302,
    licence: 'CC BY 1.0', licenceUrl: cc('by/1.0'), source: ia('kahvi037') },
  { title: 'Connect', artist: 'Aereal', album: 'mtk049', year: 2001, file: at('aereal-connect'), seconds: 293,
    licence: 'CC BY-NC-ND 1.0', licenceUrl: cc('by-nd-nc/1.0'), source: ia('mtk049') },
  { title: "Rock'n'Roll Butterfly", artist: 'Aleksi Eeben', album: 'The White Box', year: 2004, file: at('aleksi-eeben-rocknroll-butterfly'), seconds: 101,
    licence: 'CC BY-NC-ND 3.0', licenceUrl: cc('by-nc-nd/3.0'), source: ia('mtk139-converted') },
  { title: 'Fluffy Nougat', artist: 'Nullsleep', album: 'Hello World', year: 2001, file: at('nullsleep-fluffy-nougat'), seconds: 96,
    licence: 'CC BY-NC-ND 1.0', licenceUrl: cc('by-nd-nc/1.0'), source: ia('8bp017') },
  { title: 'Stare Of An Empty House', artist: 'Lee Rosevere', album: 'Play 2', year: 2007, file: at('lee-rosevere-stare-of-an-empty-house'), seconds: 204,
    licence: 'CC BY-NC-SA 2.5', licenceUrl: cc('by-nc-sa/2.5'), source: ia('WM056') },
];

/** 125 → "2:05". With `pad`, "02:05" (the four digits of the display). */
export const clock = (seconds: number, pad = false) => {
  const s = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(s / 60)).padStart(pad ? 2 : 1, '0')}:${String(s % 60).padStart(2, '0')}`;
};

/** The credit a Creative Commons licence asks for, as one line. */
export const credit = (t: Track) =>
  `${t.title} by ${t.artist} (${t.album}${t.year ? `, ${t.year}` : ''}). ${t.licence}.${t.changed ? ` Changed: ${t.changed}.` : ''} From ${t.source.replace('https://', '')}`;
