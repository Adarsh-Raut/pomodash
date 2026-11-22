/** Decode a base64 string into an ArrayBuffer (for AudioContext.decodeAudioData). */
export function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
}

/**
 * A short two-note chime made from oscillators. Used if the bell recording
 * can't be decoded, so a finished session is never silent. Returns the node
 * that ends last, so the caller can wait for it.
 */
export function playFallbackChime(ctx: AudioContext, volume: number): OscillatorNode {
  const now = ctx.currentTime;
  const notes = [
    { freq: 880, at: 0 },
    { freq: 1318.5, at: 0.28 },
  ];
  let last!: OscillatorNode;
  for (const { freq, at } of notes) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, now + at);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume * 0.6), now + at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + at + 1.4);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + at);
    osc.stop(now + at + 1.5);
    last = osc;
  }
  return last;
}
