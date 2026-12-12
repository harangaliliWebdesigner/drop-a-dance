// Minimal MP4 muxer: one H.264 video track (AVCC samples) + optional AAC audio track. No dependencies.
const cat = a => { let n = 0; for (const x of a) n += x.length; const o = new Uint8Array(n); let p = 0; for (const x of a) { o.set(x, p); p += x.length; } return o; };
const u32 = n => new Uint8Array([(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]), u16 = n => new Uint8Array([(n >> 8) & 255, n & 255]);
const U = (...n) => new Uint8Array(n), txt = s => Uint8Array.from([...s].map(c => c.charCodeAt(0))), z = n => new Uint8Array(n);
const box = (type, ...p) => { const b = cat(p); return cat([u32(b.length + 8), txt(type), b]); };
const full = (type, flags, ...p) => box(type, U(0, (flags >> 16) & 255, (flags >> 8) & 255, flags & 255), ...p);
const MATRIX = cat([u32(0x10000), z(12), u32(0x10000), z(12), u32(0x40000000)]);
const toU8 = d => d instanceof ArrayBuffer ? new Uint8Array(d.slice(0)) : new Uint8Array(d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength));
const grab = c => { const d = new Uint8Array(c.byteLength); c.copyTo(d); return d; };
export class Mp4Muxer {
  constructor(w, h, fps) { this.w = w; this.h = h; this.fps = fps; this.v = []; this.a = []; this.vdesc = null; this.adesc = null; this.rate = 44100; this.ch = 2; }
  add(chunk, meta) { if (meta && meta.decoderConfig && meta.decoderConfig.description) this.vdesc = toU8(meta.decoderConfig.description); this.v.push({ data: grab(chunk), key: chunk.type === "key" }); }
  addAudio(chunk, meta) { if (meta && meta.decoderConfig) { if (meta.decoderConfig.description) this.adesc = toU8(meta.decoderConfig.description); this.rate = meta.decoderConfig.sampleRate || this.rate; this.ch = meta.decoderConfig.numberOfChannels || this.ch; } this.a.push({ data: grab(chunk) }); }
  finish() {
    if (!this.vdesc) throw new Error("no avcC description from encoder");
    const hasA = this.a.length > 0 && this.adesc, n = this.v.length, TS = this.fps * 1000, dur = n * 1000, durMs = Math.round(dur * 1000 / TS);
    const vBytes = this.v.reduce((s, x) => s + x.data.length, 0), aBytes = hasA ? this.a.reduce((s, x) => s + x.data.length, 0) : 0;
    const stbl = (entry, samples, delta, off, keys) => box("stbl", full("stsd", 0, u32(1), entry), full("stts", 0, u32(1), u32(samples.length), u32(delta)),
      ...(keys ? [full("stss", 0, u32(keys.length), ...keys.map(u32))] : []), full("stsc", 0, u32(1), u32(1), u32(samples.length), u32(1)), full("stsz", 0, u32(0), u32(samples.length), ...samples.map(s => u32(s.data.length))), full("stco", 0, u32(1), u32(off)));
    const moov = (vOff, aOff) => {
      const avc1 = box("avc1", z(6), u16(1), z(16), u16(this.w), u16(this.h), u32(0x480000), u32(0x480000), z(4), u16(1), z(32), u16(0x18), u16(0xffff), box("avcC", this.vdesc));
      const keys = this.v.map((s, i) => s.key ? i + 1 : 0).filter(Boolean);
      const vtrak = box("trak", full("tkhd", 3, u32(0), u32(0), u32(1), z(4), u32(durMs), z(8), u16(0), u16(0), u16(0), u16(0), MATRIX, u32(this.w << 16), u32(this.h << 16)),
        box("mdia", full("mdhd", 0, u32(0), u32(0), u32(TS), u32(dur), u16(0x55c4), u16(0)), full("hdlr", 0, u32(0), txt("vide"), z(12), txt("VideoHandler\0")),
          box("minf", full("vmhd", 1, z(8)), box("dinf", full("dref", 0, u32(1), full("url ", 1))), stbl(avc1, this.v, 1000, vOff, keys))));
      let atrak = new Uint8Array(0);
      if (hasA) {
        const asc = this.adesc, esds = full("esds", 0, U(3, 25 + asc.length, 0, 0, 0), U(4, 15 + asc.length, 0x40, 0x15), z(3), u32(128000), u32(128000), U(5, asc.length), asc, U(6, 1, 2));
        const mp4a = box("mp4a", z(6), u16(1), z(8), u16(this.ch), u16(16), z(4), u32(this.rate << 16), esds), aDur = this.a.length * 1024;
        atrak = box("trak", full("tkhd", 3, u32(0), u32(0), u32(2), z(4), u32(Math.round(aDur * 1000 / this.rate)), z(8), u16(0), u16(0), u16(0x100), u16(0), MATRIX, u32(0), u32(0)),
          box("mdia", full("mdhd", 0, u32(0), u32(0), u32(this.rate), u32(aDur), u16(0x55c4), u16(0)), full("hdlr", 0, u32(0), txt("soun"), z(12), txt("SoundHandler\0")),
            box("minf", full("smhd", 0, z(4)), box("dinf", full("dref", 0, u32(1), full("url ", 1))), stbl(mp4a, this.a, 1024, aOff, null))));
      }
      return box("moov", full("mvhd", 0, u32(0), u32(0), u32(1000), u32(durMs), u32(0x10000), u16(0x100), z(10), MATRIX, z(24), u32(hasA ? 3 : 2)), vtrak, atrak);
    };
    const ftyp = box("ftyp", txt("isom"), u32(512), txt("isom"), txt("iso2"), txt("avc1"), txt("mp41")), m0 = moov(0, 0), base = ftyp.length + m0.length + 8, m1 = moov(base, base + vBytes);
    return new Blob([ftyp, m1, cat([u32(vBytes + aBytes + 8), txt("mdat")]), ...this.v.map(s => s.data), ...(hasA ? this.a.map(s => s.data) : [])], { type: "video/mp4" });
  }
}
