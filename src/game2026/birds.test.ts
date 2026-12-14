import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { makeBirdDeck } from './birds';

// Finished excerpts checked against the XC records and BirdNET. See docs/2026-BIRDS.md.
const verifiedAudio: Record<string, string> = {
  'Barred Owl': '63e1a83a6527e01c548c187f8ccba98d75e735d3f9875d28412d6261f1118ea4',
  'Eastern Whip-poor-will': '1548914ee5be60c3ff4af94139313adf533475316e1100a5f3ab681f57e01188',
  'Eastern Phoebe': '0e134710d6889228a7ed92b6bd67d65b2d18368865b1954c733110f1684cef33',
  'Eastern Meadowlark': '168c8b98fd93aca644368a62e5d54c07130827234f2930c5f312307e54a0ee8b',
  'Song Sparrow': '500e01c83e80936bb59df145bcbdd2e9a450cb81e3698ff6a4ce848413ae2bdd',
  'American Woodcock': '4199fd1d421c569c24880efc4d78dc4591c2907472e15e406152efc65abcfca2',
  'Black-and-white Warbler': 'd18f343945e1dc37686ca084cc715744cd2cf8ac4fdaf96a2a4839d5fa12c089',
  'Eastern Towhee': 'ca1cf0cd4680d8a7f9432c89ff5092f2df679d07bb949ce47dbfc4b1107d2830',
  'Northern Waterthrush': '158ec645c725747362238e4173da5dc5e7833426d8a3fe0bb7987ab1159b43e6',
  'Black-throated Blue Warbler': '967753c0cbe6c4922e9d044ccdf17c7795a5e5f585f8da723c1dd0aa246017d3',
  'Red-tailed Hawk': '81162702221b9446c4b7809cde2b5d9176626ab482b55026e55c4275c74d87ad',
  'Chestnut-sided Warbler': '7ac7734bac23e5ea015e12108274215b54df042b5dcaf94ffd393e538b18058a',
};

describe('Operation Bird Call', () => {
  it('deals four sets of six new targets with three listening and three silent questions', () => {
    const deck = makeBirdDeck();
    expect(deck).toHaveLength(4);
    const targets = new Set(deck.flat().map(q => q.name));
    expect(targets.size).toBe(24);
    for (const old of ['Veery', 'Winter Wren', 'Ovenbird', 'American Bittern', 'Olive-sided Flycatcher',
      'Northern Cardinal', 'Black-capped Chickadee', 'Common Loon', 'White-throated Sparrow', 'Red-winged Blackbird']) {
      expect(targets.has(old)).toBe(false);
    }
    for (const round of deck) {
      expect(round.map(q => q.mode)).toEqual(['sound', 'sound', 'sound', 'sight', 'sight', 'sight']);
      expect(new Set(round.flatMap(q => q.options))).toEqual(targets);
      for (const q of round) {
        expect(q.options).toHaveLength(4);
        expect(q.options[q.answer]).toBe(q.name);
        if (q.mode === 'sight') expect(q.audio).toBeNull();
      }
    }
  });

  it('pairs each target with its illustration and each sound with the exact checked MP3', () => {
    for (const q of makeBirdDeck().flat()) {
      const slug = q.name.toLowerCase().split(' ').join('-');
      expect(q.slug).toBe(slug);
      const art = readFileSync(`public/art2026/birds/${slug}.webp`);
      expect(art.toString('ascii', 8, 12)).toBe('WEBP');
      if (q.mode === 'sound') {
        const mp3 = readFileSync('public' + q.audio);
        expect(createHash('sha256').update(mp3).digest('hex')).toBe(verifiedAudio[q.name]);
      }
    }
  });
});
