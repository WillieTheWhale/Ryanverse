#!/usr/bin/env python3
"""Unpack a WOFF 1.0 file to a plain TrueType/OpenType file (no dependencies).
   python3 -I woff2ttf.py in.woff out.ttf
Used once to get a Michroma .ttf that Blender and PIL can load (the repo only has .woff/.woff2)."""
import struct, sys, zlib

def woff_to_sfnt(data: bytes) -> bytes:
    sig, flavor, length, num, _res, total_sfnt, _maj, _min, *_rest = struct.unpack('>4sIIHHIHHIIIII', data[:44])
    assert sig == b'wOFF', 'not a WOFF 1.0 file'
    tables = []
    off = 44
    for _ in range(num):
        tag, toff, comp_len, orig_len, checksum = struct.unpack('>4sIIII', data[off:off + 20])
        off += 20
        raw = data[toff:toff + comp_len]
        if comp_len != orig_len:
            raw = zlib.decompress(raw)
        assert len(raw) == orig_len
        tables.append((tag, checksum, raw))
    # sfnt header
    n = len(tables)
    max_pow = 1
    entry_sel = 0
    while max_pow * 2 <= n:
        max_pow *= 2
        entry_sel += 1
    search_range = max_pow * 16
    out = bytearray(struct.pack('>IHHHH', flavor, n, search_range, entry_sel, n * 16 - search_range))
    offset = 12 + 16 * n
    body = bytearray()
    for tag, checksum, raw in sorted(tables, key=lambda t: t[0]):
        out += struct.pack('>4sIII', tag, checksum, offset, len(raw))
        pad = (4 - len(raw) % 4) % 4
        body += raw + b'\0' * pad
        offset += len(raw) + pad
    return bytes(out + body)

if __name__ == '__main__':
    src, dst = sys.argv[1], sys.argv[2]
    open(dst, 'wb').write(woff_to_sfnt(open(src, 'rb').read()))
    print('wrote', dst)
