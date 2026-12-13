import { forwardRef, useImperativeHandle, useRef, useState } from 'react';
import { artUrl } from '../render/assets';
import type { CheerKind } from '../types';

export interface CheerLayerHandle {
  spawn(kind: CheerKind): void;
}

interface Bit {
  id: number;
  art: string;
  left: number;
  size: number;
  drift: number;
  delay: number;
  rot: number;
}

const ART: Record<CheerKind, string[]> = {
  swish: ['hoops/ball', 'hoops/ball-money', 'hoops/ball'],
  boba: ['boba/cup', 'boba/pearl-gold', 'boba/fruit-strawberry'],
  squeak: ['guinea/gerald-run1', 'guinea/treat-star', 'guinea/treat-carrot'],
  confetti: ['hub/family-badge', 'guinea/treat-medal', 'guinea/treat-star'],
};
const MAX_LIVE = 60;

/** Illustrated Nano Banana 3 sprite bursts that fly up the TV when the family taps a cheer button. */
export const CheerLayer = forwardRef<CheerLayerHandle>(function CheerLayer(_, ref) {
  const [bits, setBits] = useState<Bit[]>([]);
  const nextId = useRef(1);

  useImperativeHandle(ref, () => ({
    spawn(kind) {
      const arts = ART[kind];
      const base = Math.random() < .5 ? 13 : 87;
      const fresh: Bit[] = Array.from({ length: 5 }, (_, i) => ({
        id: nextId.current++,
        art: arts[i % arts.length],
        left: base + (Math.random() - 0.5) * 14,
        size: 74 + Math.random() * 44,
        drift: (Math.random() - 0.5) * 240,
        delay: i * 0.05,
        rot: (Math.random() - 0.5) * 32,
      }));
      setBits((prev) => [...prev, ...fresh].slice(-MAX_LIVE));
      const ids = new Set(fresh.map((b) => b.id));
      setTimeout(() => setBits((prev) => prev.filter((b) => !ids.has(b.id))), 2000);
    },
  }));

  return (
    <div className="ou26-cheer-layer" aria-hidden>
      {bits.map((b) => (
        <img
          key={b.id}
          src={artUrl(b.art)}
          alt=""
          className="ou26-cheer-bit ou26-cheer-img"
          style={{
            left: `${b.left}%`,
            width: b.size,
            height: b.size,
            animationDelay: `${b.delay}s`,
            ['--drift' as string]: `${b.drift}px`,
            ['--rot' as string]: `${b.rot}deg`,
          }}
        />
      ))}
    </div>
  );
});
