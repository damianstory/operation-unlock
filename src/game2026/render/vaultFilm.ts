import { artUrl, VAULT_FRAME_COUNT, vaultFrameId } from './assets';

const LOOKAHEAD = 8;

/** Keep the film compressed during Bird Call. Decode only the next half-second.
 * A failed or late frame leaves the previous canvas intact. The final still is independent. */
export class VaultFilm {
  private abort = new AbortController();
  private blobs = new Map<number, Blob>();
  private ready = new Map<number, ImageBitmap>();
  private position = 1;
  private next = 1;

  constructor() {
    for (let i = 0; i < 4; i++) void this.fetchFrames();
  }

  private async fetchFrames() {
    const signal = this.abort.signal;
    while (this.next <= VAULT_FRAME_COUNT && !signal.aborted) {
      const frame = this.next++;
      try {
        const response = await fetch(artUrl(vaultFrameId(frame)), { signal });
        if (!response.ok) continue;
        const blob = await response.blob();
        if (!signal.aborted && frame >= this.position) this.blobs.set(frame, blob);
      } catch { /* The separately loaded stills cover missing frames. */ }
    }
  }

  /** Decide once before the first bolt. A long gap would freeze the door mid-swing. */
  get playable() {
    for (let i = 1; i < VAULT_FRAME_COUNT; i++) {
      if (!this.blobs.has(i) && !this.blobs.has(i + 1)) return false;
    }
    return true;
  }

  at(frame: number) {
    this.position = frame;
    for (const [i, image] of this.ready) {
      if (i < frame) {
        image.close();
        this.ready.delete(i);
      }
    }
    for (const [i, blob] of this.blobs) {
      if (i >= frame + LOOKAHEAD) continue;
      this.blobs.delete(i);
      if (i < frame) continue;
      void createImageBitmap(blob).then(image => {
        if (this.abort.signal.aborted || i < this.position) image.close();
        else this.ready.set(i, image);
      }).catch(() => undefined);
    }
    return this.ready.get(frame);
  }

  dispose() {
    this.abort.abort();
    for (const image of this.ready.values()) image.close();
    this.ready.clear();
    this.blobs.clear();
  }
}
