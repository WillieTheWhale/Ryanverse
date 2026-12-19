#!/usr/bin/env python3 -I
"""Puts the blog's period pictures on the shelf.

Reads the gathered originals in assets/source/back/visual/ and writes the copies the site serves:

  public/heaven/gifs/<name>.gif   the small animations a post can use ({% gif name="..." /%})
  public/heaven/gifs/<name>.png   one still frame of each, shown when nothing may move
  public/heaven/ui/icons/         message and title-bar icons for the small windows
  public/heaven/ui/88x31/         the buttons in the machine's four trays (each with a still .png beside it)
  public/heaven/buttons/          88 x 31 buttons a post can use ({% button88 shelf="..." /%}), each with a still
  public/heaven/avatars/          faces a guest book entry can carry
  src/heaven/gifs.json            names, sizes and descriptions (the editor's list is made from this)
  src/heaven/buttons.json         the same for the 88 x 31 buttons
  src/heaven/avatars.json
  assets/shipped-shelf.jsonl      one line per shipped file, for ASSETS.md

A GIF or button that would flash more than three times a second is slowed: only the frame delays in the file
are changed, the pictures are untouched. Run:  python3 -I scripts/heaven/shelf.py
"""
import json, os, shutil, struct, sys
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC = os.path.join(ROOT, 'assets/source/back/visual')
PUB = os.path.join(ROOT, 'public/heaven')

# name: (original, words for people who cannot see it ('' = decoration), kind)
GIFS = {
    'new': ('web-002', 'New!', ''),
    'new-burst': ('web-017', 'New', ''),
    'updated': ('web-010', 'Updated', ''),
    'star-spin': ('star-028', '', ''),
    'star-gold': ('star-031', '', ''),
    'star-red': ('star-018', '', ''),
    'star-rainbow': ('star-025', '', ''),
    'stars-row': ('star-042', '', ''),
    'sparkle': ('star-014', '', ''),
    'sparkle-purple': ('star-015', '', ''),
    'twinkle': ('star-005', '', ''),
    'flame': ('sky-006', '', ''),
    'under-construction': ('web-016', 'Under construction', ''),
    'construction-sign': ('web-024', 'Under construction', ''),
    'email': ('web-009', 'Mail', ''),
    'mailbox': ('web-005', '', ''),
    'welcome': ('web-023', 'Welcome to my homepage', ''),
    'skull': ('misc-024', '', ''),
    'skeleton': ('misc-014', '', ''),
    'alien': ('misc-029', '', ''),
    'globe': ('tech-003', '', ''),
    'earth': ('tech-011', '', ''),
    'cd': ('music-018', '', ''),
    'cd-small': ('music-002', '', ''),
    'boombox': ('music-003', '', ''),
    'headphones': ('music-015', '', ''),
    'butterfly': ('misc-004', '', ''),
    'angel': ('angel-025', '', ''),
    'dove': ('angel-002', '', ''),
    'halo': ('angel-026', '', ''),
    'wings': ('angel-023', '', ''),
    'moon': ('sky-004', '', ''),
    'smiley': ('smiley-010', '', ''),
    'cool': ('smiley-009', '', ''),
    'counter': ('meta-009', 'An old hit counter', ''),
    'arrow': ('web-036', '', ''),
    'rainbow-line': ('divider-001', '', 'line'),
    'hearts-line': ('divider-011', '', 'line'),
    'eye': ('misc-016', 'Eye on the net', ''),
    'floppy': ('tech-001', '', ''),
    'computer': ('tech-015', '', ''),
    'enter': ('sky-013', 'Enter', ''),
}
ICONS = ['msg-error-32', 'msg-warning-32', 'msg-information-32', 'msg-question-32', 'msg-error-16', 'msg-warning-16',
         'msg-information-16', 'msg-question-16', 'notepad-16', 'world-16', 'cd-audio-cd-16', 'users-16', 'mailbox-world-16',
         'write-file-16', 'help-book-big-16', 'loudspeaker-rays-16', 'directory-favorites-16', 'computer-16',
         'console-prompt-16', 'user-world-16', 'directory-closed-16']
TRAYS = {  # the four slots on the console, and what each is for
    'guestbook': 'gifs/web-033', 'winamp': 'buttons88x31/btn-music-014', 'netscape': 'buttons88x31/btn-browser-018',
    'notepad': 'buttons88x31/btn-notepad-001',
}
BUTTONS = {  # the shelf of 88 x 31 buttons for posts: name: (original, what it says)
    'best-viewed-with-eyes': ('btn-res-005', 'Best viewed with eyes'),
    'best-viewed-800x600': ('btn-res-003', 'Best viewed at 800 by 600'),
    'made-with-notepad': ('btn-notepad-009', 'Made with Notepad, the right way'),
    'no-frames': ('btn-anti-007', 'No frames now!'),
    'any-browser': ('btn-browser-001', 'Any browser'),
    'geocities': ('btn-host-005', 'GeoCities'),
    'netscape-now': ('btn-browser-019', 'Netscape now!'),
    'internet-explorer': ('btn-browser-003', 'Microsoft Internet Explorer'),
    'made-on-a-mac': ('btn-mac-009', 'Made on a Mac'),
    'midi-files': ('btn-music-007', 'MIDI files now!'),
    'built-listening-to-winamp': ('btn-music-013', 'Built listening to Winamp'),
    'get-flash': ('btn-plugin-005', 'Get Flash'),
    'quicktime': ('btn-plugin-011', 'QuickTime: get 4'),
    'realplayer': ('btn-plugin-014', 'RealPlayer, free'),
    'java': ('btn-plugin-009', 'Java: get it now'),
    'too-cool': ('btn-misc-037', 'Too cool now!'),
    'sign-my-guestbook': ('btn-guestbook-009', 'Sign my guest book'),
    'web-ring': ('btn-ring-001', 'Web ring'),
}
AVATARS = ['smile', 'biggrin', 'cool', 'wink', 'razz', 'surprised', 'confused', 'neutral', 'lol', 'mrgreen', 'geek', 'rolleyes']
AVATAR_WORDS = {'smile': 'smiling', 'biggrin': 'grinning', 'cool': 'wearing sunglasses', 'wink': 'winking', 'razz': 'tongue out',
                'surprised': 'surprised', 'confused': 'confused', 'neutral': 'straight-faced', 'lol': 'laughing',
                'mrgreen': 'green and grinning', 'geek': 'wearing glasses', 'rolleyes': 'rolling its eyes'}

manifest = {}
for line in open(os.path.join(SRC, 'manifest.jsonl')):
    row = json.loads(line)
    manifest[row['file']] = row
shipped = []


def ship(rel_src, rel_out, use, changed=''):
    m = manifest.get(rel_src, {})
    shipped.append({'file': 'public/heaven/' + rel_out, 'use': use + (' (' + changed + ')' if changed else ''),
                    'source': m.get('source', 'unknown'), 'author': 'see source', 'license': m.get('license', 'not stated'),
                    'original': 'assets/source/back/visual/' + rel_src})


def blocks(data):
    """Walks a GIF file and yields (offset of a graphic control block's delay field) for every frame."""
    p = 6
    flags = data[10]
    p = 13 + (3 * (2 << (flags & 7)) if flags & 0x80 else 0)
    while p < len(data):
        b = data[p]
        if b == 0x3B:
            return
        if b == 0x21:
            label = data[p + 1]
            if label == 0xF9 and data[p + 2] == 4:
                yield p + 4
            p += 2
            while data[p]:
                p += data[p] + 1
            p += 1
        elif b == 0x2C:
            lf = data[p + 9]
            p += 10 + (3 * (2 << (lf & 7)) if lf & 0x80 else 0)
            p += 1
            while data[p]:
                p += data[p] + 1
            p += 1
        else:
            return  # padding or junk after the last frame: some old files have it


def shown(cs):
    """What browsers do with a delay in hundredths: under 2 is played as 10."""
    return 10 if cs < 2 else cs


def analyse(path):
    """Frame delays (hundredths), mean brightness of each frame over black, and the fullest frame."""
    im = Image.open(path)
    n = getattr(im, 'n_frames', 1)
    lum, cover = [], []
    for i in range(n):
        im.seek(i)
        f = im.convert('RGBA')
        raw = f.resize((min(f.width, 48), min(f.height, 48))).tobytes()
        count = len(raw) // 4
        tot = cov = 0.0
        for k in range(0, len(raw), 4):
            a = raw[k + 3] / 255
            tot += (0.2126 * raw[k] + 0.7152 * raw[k + 1] + 0.0722 * raw[k + 2]) / 255 * a
            cov += a
        lum.append(tot / count)
        cover.append(cov / count)
    return n, lum, cover


def flashes_per_second(lum, delays):
    """Pairs of opposing brightness changes of a tenth or more, per second of the loop."""
    if len(lum) < 2:
        return 0.0
    seq = lum + [lum[0]]
    last, direction, turns = seq[0], 0, 0
    for v in seq[1:]:
        if abs(v - last) >= 0.10:
            d = 1 if v > last else -1
            if d != direction:
                turns += 1
                direction = d
            last = v
    seconds = sum(shown(d) for d in delays) / 100
    return (turns / 2) / seconds if seconds else 0.0


def put_anim(rel_src, rel_out, use):
    """Copies one GIF to the shelf, slowed if it would flash too fast, with a still frame beside it (.png).
    Returns (width, height, number of frames)."""
    src = os.path.join(SRC, rel_src)
    data = bytearray(open(src, 'rb').read())
    offs = list(blocks(data))
    delays = [struct.unpack_from('<H', data, o)[0] for o in offs]
    n, lum, cover = analyse(src)
    changed = ''
    if delays:
        rate = flashes_per_second(lum[:len(delays)], delays)
        if rate > 3.0:
            k = rate / 2.8
            for o, d in zip(offs, delays):
                struct.pack_into('<H', data, o, min(65535, int(round(shown(d) * k + 0.5))))
            new = [struct.unpack_from('<H', data, o)[0] for o in offs]
            changed = 'frame delays lengthened %.1f times so that it flashes under three times a second' % k
            print('  slowed %-28s %.1f flashes/s -> %.1f' % (rel_out, rate, flashes_per_second(lum[:len(new)], new)))
    out = os.path.join(PUB, rel_out)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    open(out, 'wb').write(data)
    im = Image.open(src)
    best = max(range(n), key=lambda i: cover[i] + lum[i]) if n > 1 else 0
    im.seek(best)
    im.convert('RGBA').save(out[:-4] + '.png', optimize=True)
    ship(rel_src, rel_out, use, changed)
    shipped.append({'file': 'public/heaven/' + rel_out[:-4] + '.png', 'use': 'still frame of the file above, shown when nothing may move',
                    'source': 'frame %d of the same file' % best, 'author': 'see the file above', 'license': 'see the file above',
                    'original': 'assets/source/back/visual/' + rel_src})
    return im.width, im.height, n


def put_gif(name, stem, words, kind):
    w, h, _ = put_anim('gifs/%s.gif' % stem, 'gifs/%s.gif' % name, 'old web GIF "%s" for posts' % name)
    return {'w': w, 'h': h, 'alt': words, **({'kind': kind} if kind else {})}


def copy(rel_src, rel_out, use):
    out = os.path.join(PUB, rel_out)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    shutil.copyfile(os.path.join(SRC, rel_src), out)
    ship(rel_src, rel_out, use)


def main():
    for d in ('gifs', 'ui/icons', 'ui/88x31', 'buttons', 'avatars'):
        shutil.rmtree(os.path.join(PUB, d), ignore_errors=True)
    gifs = {}
    for name, (stem, words, kind) in GIFS.items():
        gifs[name] = put_gif(name, stem, words, kind)
    for icon in ICONS:
        copy('icons/icon-%s.png' % icon, 'ui/icons/%s.png' % icon, 'icon in the small windows')
    for name, stem in TRAYS.items():
        put_anim('%s.gif' % stem, 'ui/88x31/%s.gif' % name, '88 x 31 button in the machine\'s tray')
    buttons = {}
    for name, (stem, words) in BUTTONS.items():
        put_anim('buttons88x31/%s.gif' % stem, 'buttons/%s.gif' % name, '88 x 31 button "%s" for posts' % name)
        buttons[name] = {'alt': words}
    avatars = []
    for a in AVATARS:
        copy('emoticons/phpbb/phpbb-%s.gif' % a, 'avatars/%s.gif' % a, 'face a guest book entry can carry')
        im = Image.open(os.path.join(SRC, 'emoticons/phpbb/phpbb-%s.gif' % a))
        avatars.append({'id': a, 'src': '/heaven/avatars/%s.gif' % a, 'alt': 'a small yellow face, ' + AVATAR_WORDS[a], 'w': im.width, 'h': im.height})
    json.dump(gifs, open(os.path.join(ROOT, 'src/heaven/gifs.json'), 'w'), indent=1)
    json.dump(avatars, open(os.path.join(ROOT, 'src/heaven/avatars.json'), 'w'), indent=1)
    json.dump(buttons, open(os.path.join(ROOT, 'src/heaven/buttons.json'), 'w'), indent=1)
    with open(os.path.join(ROOT, 'assets/shipped-shelf.jsonl'), 'w') as f:
        for row in shipped:
            f.write(json.dumps(row) + '\n')
    total = sum(os.path.getsize(os.path.join(dp, fn)) for dp, _, fns in os.walk(PUB) for fn in fns
                if any(part in dp for part in ('/gifs', '/ui/', '/avatars', '/buttons')))
    print('%d GIFs, %d icons, %d buttons, %d avatars; %d KB in all' % (len(gifs), len(ICONS), len(TRAYS) + len(BUTTONS), len(avatars), total // 1024))


if __name__ == '__main__':
    main()
