import { describe, expect, it } from "vitest";
import { base64ToArrayBuffer } from "@/lib/audio";
import { BELL_MP3_BASE64 } from "@/lib/bell-sound-data";

describe("base64ToArrayBuffer", () => {
  it("round-trips bytes", () => {
    const buf = base64ToArrayBuffer(Buffer.from([0, 1, 2, 250, 255]).toString("base64"));
    expect([...new Uint8Array(buf)]).toEqual([0, 1, 2, 250, 255]);
  });
});

describe("embedded bell", () => {
  it("is the complete MP3 (so it can be decoded without any request)", () => {
    const bytes = new Uint8Array(base64ToArrayBuffer(BELL_MP3_BASE64));
    expect(bytes.length).toBe(62737);
    // An MP3 starts with an ID3 tag or an MPEG frame sync (0xFFEx)
    const isId3 = bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33;
    const isFrame = bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0;
    expect(isId3 || isFrame).toBe(true);
  });
});
