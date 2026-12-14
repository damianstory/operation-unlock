import { describe, expect, it } from 'vitest';
import { CONFIG, retrySpeed } from '../config';
import { Boba } from './Boba';
import { Guinea } from './Guinea';
import { Hoops } from './Hoops';
import { isTextAnswerCorrect, makeHomeworkDeck } from './homeworkQuestions';
import type { MiniGame, MiniInput } from './MiniGame';
import { Protein } from './Protein';
import { GAMES } from './registry';
import { effectiveRoles } from './roles';

const DT = 1 / 60;
const idle = (): MiniInput => ({ pointer: null, axis: 0, down: false, pressed: false, released: false, pressed2: false });

/** Run a game with a "player" function until it ends (or a time limit). Checks numbers stay sane. */
function play<G extends MiniGame>(game: G, player: (g: G, input: MiniInput) => void, maxSeconds = 400): G {
  for (let t = 0; t < maxSeconds && game.status === 'playing'; t += DT) {
    const input = idle();
    player(game, input);
    game.tick(DT, input);
    const hud = game.hud();
    expect(Number.isFinite(hud.progress)).toBe(true);
    expect(hud.progress).toBeGreaterThanOrEqual(0);
    expect(hud.progress).toBeLessThanOrEqual(1);
    game.drainSounds();
  }
  return game;
}

describe('every mini-game can be lost: a player who does nothing fails', () => {
  for (const slot of [1, 2, 3, 4] as const) {
    it(`${GAMES[slot].title}: no input = mission failed`, () => {
      const game = play(GAMES[slot].create(1, 11), () => undefined);
      expect(game.status).toBe('lost');
    });
  }
});

describe('every mini-game can be won with skill', () => {
  it('BUZZER BEATER: a player who reads the hoop and the defender wins before the buzzer', () => {
    let wins = 0;
    for (const seed of [1, 2, 3]) {
      const game = play(new Hoops(1, seed), (g, input) => {
        // Lead the hoop: aim where it will be when the ball arrives (about 1.1 s later).
        let x = g.hoopX + g.hoopDir * CONFIG.hoops.hoopSpeed[g.stage] * 1.1;
        if (x > 1400) x = 2800 - x;
        if (x < 1030) x = 2060 - x;
        input.pointer = Hoops.powerFor(x);
        input.pressed = !g.ball && g.defenderUp < 0.05 && Math.abs(g.power - input.pointer) < 0.01;
      });
      if (game.status === 'won') wins++;
      expect(game.points).toBeGreaterThan(10);
    }
    expect(wins).toBeGreaterThanOrEqual(2);
  });

  it('BUZZER BEATER: bad aim never scores', () => {
    const game = play(new Hoops(1, 4), (_, input) => {
      input.pointer = 0;
      input.pressed = true;
    });
    expect(game.points).toBe(0);
    expect(game.status).toBe('lost');
  });

  it('BOBA RUSH: a player who catches the right things and dodges the gross ones wins', () => {
    const lanes = [520, 740, 960, 1180, 1400];
    for (const seed of [1, 2, 3]) {
      const game = play(new Boba(1, seed), (g, input) => {
        const falling = g.drops.filter((d) => d.warn <= 0 && d.y < 880).sort((a, b) => b.y - a.y);
        const needFruit = g.got >= g.need - 1 && g.gotFruits < 1;
        const needPearl = g.got >= g.need - 1 && g.gotPearls < 1;
        const good =
          (needFruit && falling.find((d) => d.kind === 'fruit')) ||
          (needPearl && falling.find((d) => d.kind === 'pearl' || d.kind === 'gold')) ||
          falling.find((d) => d.kind === 'pearl' || d.kind === 'fruit' || d.kind === 'gold');
        const danger = falling.find((d) => (d.kind === 'gross' || d.kind === 'wrong') && d.y > 620 && Math.abs(lanes[d.lane] - g.cupX) < 140);
        let target = good ? lanes[good.lane] : g.cupX;
        // Step aside when something bad is about to land in the cup.
        if (danger && (!good || good.lane === danger.lane)) target = lanes[danger.lane] + (lanes[danger.lane] > 960 ? -220 : 220);
        input.pointer = Boba.pointerAt(target);
      });
      expect(game.status).toBe('won');
      expect(game.served).toBe(CONFIG.boba.orders);
    }
  });

  it('PROTEIN INVADERS: a simple player who aims, fires and dodges beats the boss in most runs', () => {
    let wins = 0;
    const seeds = [1, 2, 3, 4, 5, 6, 7, 8];
    for (const seed of seeds) {
      const game = play(new Protein(1, seed), (g, input) => {
        input.down = true;
        // Where does the player want to be? Under the boss, or under the lowest junk food.
        let want = g.x;
        if (g.boss) want = g.boss.x;
        else {
          const alive = g.enemies.filter((e) => e.alive);
          if (alive.length > 0) {
            const lowest = alive.sort((a, b) => b.row - a.row || Math.abs(g.gridX + a.col * 124 - g.x) - Math.abs(g.gridX + b.col * 124 - g.x))[0];
            want = g.gridX + lowest.col * 124 + g.dir * 30;
          }
        }
        // Dodge: work out where each falling thing will land, and stay out of those spots.
        const landings = g.bombs
          .filter((b) => b.y < 1000 && (900 - b.y) / b.vy < 1.2)
          .map((b) => {
            // It can touch the shaker from y = 900 on.
            let x = b.x + b.vx * Math.max(0, (900 - b.y) / b.vy);
            if (x < 340) x = 680 - x;
            if (x > 1580) x = 3160 - x;
            return { x, r: b.r + 90 };
          });
        const safe = (x: number) => landings.every((l) => Math.abs(l.x - x) > l.r);
        if (!safe(want) || !safe(g.x)) {
          let best = g.x;
          let bestCost = Infinity;
          for (let x = 400; x <= 1520; x += 20) {
            if (!safe(x)) continue;
            const cost = Math.abs(x - g.x) + Math.abs(x - want) * 0.3;
            if (cost < bestCost) {
              bestCost = cost;
              best = x;
            }
          }
          want = best;
        }
        if (Math.abs(want - g.x) > 12) input.axis = want > g.x ? 1 : -1;
        // Never walk into a falling thing: wait for it to pass.
        if (input.axis !== 0 && safe(g.x) && !safe(g.x + input.axis * 45)) input.axis = 0;
      });
      if (game.status === 'won') wins++;
      expect(game.wave).toBe(4); // always gets to the boss
    }
    // Winnable with skill, and not a free win: this basic player wins most runs but not all.
    expect(wins).toBeGreaterThanOrEqual(seeds.length / 2);
  });

  it('GUINEA-LYMPICS: a player who reads the course gets a 9.0 and reaches the finish', () => {
    for (const seed of [1, 2, 3]) {
      const game = play(new Guinea(1, seed), (g, input) => {
        const isObs = (k: string) => k === 'cody' || k === 'hurdle' || k === 'poop';
        const v = CONFIG.guinea.speed[0] + (CONFIG.guinea.speed[1] - CONFIG.guinea.speed[0]) * Math.min(1, g.distance / g.length);
        const ahead = g.things.filter((t) => {
          if (t.done) return false;
          const dx = t.at - g.distance;
          const closing = t.kind === 'cody' ? v + 230 : v;
          const tti = dx / closing;
          return dx > -70 && tti < 0.36;
        });
        const blocked = (tier: number) => ahead.some((t) => t.tier === tier && isObs(t.kind));
        const treat = ahead.find((t) => t.kind === 'carrot' || t.kind === 'star' || t.kind === 'gold');
        // Go for the nearest treat if its level is clear; if not, go to any clear level next to us.
        let want = g.tier;
        if (treat && !blocked(treat.tier)) want = treat.tier;
        else if (blocked(g.tier)) want = [g.tier + 1, g.tier - 1].find((t) => t >= 0 && t <= 2 && !blocked(t)) ?? g.tier;
        if (want > g.tier && !blocked(g.tier + 1)) input.pressed = true;
        else if (want < g.tier && !blocked(g.tier - 1)) input.pressed2 = true;
        else if (blocked(g.tier)) {
          if (g.tier < 2 && !blocked(g.tier + 1)) input.pressed = true;
          else if (g.tier > 0 && !blocked(g.tier - 1)) input.pressed2 = true;
        }
      });
      expect(game.status).toBe('won');
      expect(game.judges).toBeGreaterThanOrEqual(9);
    }
  });

  it('GUINEA-LYMPICS: the displayed score agrees with the finish decision, even one point short', () => {
    for (const seed of [1, 7, 11, 20]) {
      for (const delta of [-1, 0, 1]) {
        const game = new Guinea(1, seed);
        game.points = game.target + delta;
        game.distance = game.length - 1;
        game.tick(DT, idle());
        expect(game.status).toBe(delta < 0 ? 'lost' : 'won');
        expect(Number(game.hud().goalValue) >= 9).toBe(game.status === 'won');
        if (delta === 0) expect(game.hud().goalValue).toBe('9.0');
      }
    }
  });

  it('GUINEA-LYMPICS: a late hit costs two tenths even with surplus treats and a restored heart', () => {
    for (const kind of ['cody', 'poop', 'hurdle'] as const) {
      const game = new Guinea(1, 5);
      game.points = game.target * 2;
      game.distance = game.length - 300;
      const at = game.distance + 20;
      game.things = [{ tier: 0, kind, at, beatAt: at, done: false }];
      expect(game.judges).toBe(10);
      game.tick(DT, idle());
      expect(game.hud().goalValue).toBe('9.8');
      game.addLife();
      expect(game.lives).toBe(CONFIG.guinea.lives);
      game.distance = game.length - 1;
      game.tick(DT, idle());
      expect(game.judges).toBe(9.8);
      expect(game.status).toBe('won');
    }
    const clean = new Guinea(2, 5);
    clean.points = clean.target * 2;
    clean.distance = clean.length - 1;
    clean.tick(DT, idle());
    expect(clean.judges).toBe(10);
    expect(clean.status).toBe('won');
  });

  it('GUINEA-LYMPICS: each damaging collision raises the 9.0 target, with no duplicate penalty during immunity', () => {
    for (const recover of [false, true]) {
      const game = new Guinea(1, 7);
      game.points = game.target;
      const hit = () => {
        const at = game.distance + 10;
        game.things = [{ tier: 0, kind: 'hurdle', at, beatAt: at, done: false }];
        game.tick(DT, idle());
      };
      hit();
      hit();
      expect(game.judges).toBe(8.8);
      for (let i = 0; i < 80; i++) game.tick(DT, idle());
      hit();
      expect(game.judges).toBe(8.6);
      const needed = game.pointsNeeded;
      expect(needed).toBeGreaterThan(0);
      game.points += needed - (recover ? 0 : 1);
      game.distance = game.length - 1;
      game.tick(DT, idle());
      expect(game.pointsNeeded).toBe(recover ? 0 : 1);
      expect(game.judges).toBe(recover ? 9 : 8.9);
      expect(game.status).toBe(recover ? 'won' : 'lost');
    }
  });

  it('GUINEA-LYMPICS: a rapid two-lane move clears the intermediate obstacle but staying there costs a heart', () => {
    for (const doubleTap of [true, false]) {
      const game = new Guinea(1, 5);
      game.things = [{ tier: 1, kind: 'hurdle', at: 25, beatAt: 25, done: false }];
      game.tick(DT, { ...idle(), pressed: true, pressed2: true });
      expect(game.tier).toBe(1);
      game.tick(DT, { ...idle(), pressed: doubleTap });
      for (let i = 0; i < 10; i++) game.tick(DT, idle());
      expect(game.lives).toBe(CONFIG.guinea.lives - (doubleTap ? 0 : 1));
    }
  });

  it('GUINEA-LYMPICS: family signs do not buy a score or grant unlimited hearts', () => {
    const game = new Guinea(1, 7);
    game.addLife();
    expect(game.lives).toBe(CONFIG.guinea.lives + 1);
    for (let i = 0; i < 20; i++) {
      game.time += 20;
      game.cheer('squeak');
      game.addLife();
    }
    expect(game.lives).toBe(CONFIG.guinea.lives + 1);
    game.lives = 1;
    game.addLife();
    game.time += 20;
    game.addLife();
    expect(game.lives).toBe(2);
    expect(game.points).toBe(0);
    expect(game.canUseHype).toBe(false);
  });

  it('GUINEA-LYMPICS: a safe run with too few carrots does not win', () => {
    const game = new Guinea(1, 7);
    game.things = game.things.filter((t) => t.kind === 'carrot' || t.kind === 'star' || t.kind === 'gold').map((t) => ({ ...t, tier: 2 }));
    play(game, () => undefined);
    expect(game.lives).toBe(CONFIG.guinea.lives);
    expect(game.status).toBe('lost');
  });
});

describe('fails are real, retries get kinder', () => {
  it('each retry slows the game a little, up to a limit', () => {
    expect(retrySpeed(1)).toBe(1);
    expect(retrySpeed(2)).toBeCloseTo(1 - CONFIG.forgiveness.slowPerRetry);
    expect(retrySpeed(9)).toBeCloseTo(1 - CONFIG.forgiveness.maxSlow);
  });

  it('the final try keeps the same targets and starting lives', () => {
    const attempt = CONFIG.team.maxTriesPerRound;
    expect(attempt).toBe(2);
    expect(new Boba(attempt, 1).lives).toBe(CONFIG.boba.lives);
    expect(new Protein(attempt, 1).lives).toBe(CONFIG.protein.lives);
    expect(new Hoops(attempt, 1).target).toBe(CONFIG.hoops.targetPoints);
    expect(new Guinea(attempt, 1).target).toBe(new Guinea(1, 1).target);
  });

  it('a full Family Hype Meter helps: +1 life, or more time in basketball', () => {
    const boba = new Boba(1, 1);
    boba.addLife();
    expect(boba.lives).toBe(CONFIG.boba.lives + 1);
    const hoops = new Hoops(1, 1);
    hoops.addLife();
    expect(hoops.timeLeft).toBe(CONFIG.hoops.seconds + CONFIG.hoops.hypeSeconds);
  });

  it('the same seed gives the same guinea pig course', () => {
    expect(new Guinea(1, 5).things).toEqual(new Guinea(1, 5).things);
  });

  it('BUZZER BEATER: even continuous cheers cannot keep an idle player in the game', () => {
    const game = play(new Hoops(1, 3), g => g.addLife(), 47);
    expect(game.status).toBe('lost');
    expect(game.time).toBeCloseTo(CONFIG.hoops.seconds + 2 * CONFIG.hoops.hypeSeconds, 1);
    expect(game.moreTime).toBe(false);
  });

  it('BUZZER BEATER: Family Hype time bonus never regresses the stage', () => {
    const hoops = new Hoops(1, 1);
    hoops.timeLeft = CONFIG.hoops.seconds * (2 / 3) - 0.5;
    hoops.tick(DT, idle());
    expect(hoops.stage).toBe(1);
    hoops.drainSounds();

    hoops.addLife();
    hoops.drainSounds();
    hoops.tick(DT, idle());
    expect(hoops.stage).toBe(1);
    expect(hoops.drainSounds().some((s) => s.name === 'wave')).toBe(false);
  });

  it('BOBA RUSH: all five slider stops, including both ends, catch at the centre', () => {
    for (let lane = 0; lane < 5; lane++) {
      const game = new Boba(1, 19);
      const input = { ...idle(), pointer: Boba.pointerFor(lane) };
      for (let i = 0; i < 50; i++) game.tick(DT, input);
      expect(game.cupX).toBeCloseTo(520 + 220 * lane, 1);
      game.drops = [{ lane, kind: 'pearl', y: 878, icon: '⚫', warn: 0, spin: 0 }];
      game.tick(DT, input);
      expect(game.got).toBe(1);
    }
  });

  it('BOBA RUSH: a catch at the deadline wins order nine and protects the handoff', () => {
    for (const served of [0, CONFIG.boba.orders - 1]) {
      const game = new Boba(1, 31);
      game.served = served;
      game.need = CONFIG.boba.firstOrderSize + Math.floor(served / 3);
      game.got = game.gotPearls = game.need - 1;
      game.patience = .001;
      game.drops = [
        { lane: 2, y: 879, kind: 'fruit', icon: game.flavor, warn: 0, spin: 0 },
        { lane: 2, y: 879, kind: 'gross', icon: '🧦', warn: 0, spin: 0 },
        { lane: 3, y: 170, kind: 'mascara', icon: '💄', warn: .2, spin: 0 },
      ];
      game.tick(DT, idle());
      expect(game.lives).toBe(CONFIG.boba.lives);
      expect(game.served).toBe(served + 1);
      expect(game.drops).toEqual([]);
      expect(game.status).toBe(served ? 'won' : 'playing');
    }
  });

  it('BOBA RUSH: family gold helps with the missing ingredient and is capped per customer', () => {
    const game = new Boba(1, 4);
    game.addLife();
    expect(game.canUseHype).toBe(false);
    game.time += 10;
    game.got = game.gotPearls = 1;
    for (let i = 0; i < 50; i++) game.addLife();
    expect(game.rewardLabel).toBe('Gold incoming');
    for (let i = 0; i < 40; i++) game.tick(DT, idle());
    const gift = game.drops.find(d => d.family)!;
    expect(gift.kind).toBe('fruit');
    expect(gift.icon).toBe(game.flavor);
    expect(gift.warn).toBeGreaterThan(.6);
    game.cupX = 520 + gift.lane * 220;
    gift.y = 879;
    gift.warn = 0;
    game.tick(DT, idle());
    expect(game.got).toBe(3);
    expect(game.gotFruits).toBe(1);
    game.time += 11;
    expect(game.canUseHype).toBe(false);
    expect(game.lives).toBe(CONFIG.boba.lives + 1);
  });

  it('BOBA RUSH: customer timeout clears warning fruit and wrong-fruit drops', () => {
    const boba = new Boba(1, 1);
    boba.drops = [
      { lane: 0, y: 170, kind: 'fruit', icon: boba.flavor, warn: 0.5, spin: 0 },
      { lane: 1, y: 170, kind: 'wrong', icon: '🥭', warn: 0.5, spin: 0 },
      { lane: 2, y: 170, kind: 'pearl', icon: '⚫', warn: 0.5, spin: 0 },
    ];
    boba.patience = 0.001;
    boba.tick(DT, idle());
    expect(boba.drops.map((d) => d.kind)).toEqual(['pearl']);
  });

  it('PROTEIN INVADERS: rage changes speed without jumping across the field', () => {
    const game = new Protein(1, 7);
    game.wave = 4;
    game.enemies = [];
    const maxHp = CONFIG.protein.bossHp;
    game.boss = { x: 960, y: 230, hp: Math.floor(maxHp / 2) + 1, maxHp, flash: 0, t: 0 };
    for (let i = 0; i < 460; i++) game.tick(DT, idle());
    const { x, y } = game.boss;
    game.shots = [{ x, y: y + 35, vx: 0 }];
    game.tick(DT, idle());
    expect(game.enraged).toBe(true);
    game.bombs = [];
    let prevX = game.boss.x;
    for (let i = 0; i < 35; i++) {
      game.tick(DT, idle());
      expect(Math.abs(game.boss.x - prevX)).toBeLessThan(10);
      prevX = game.boss.x;
    }
    expect(game.bombs).toHaveLength(0);
  });

  it('PROTEIN INVADERS: family helps once per wave, repairing damage before giving Triple Scoop', () => {
    const game = new Protein(1, 7);
    game.addLife();
    expect(game.power).toBe(0);
    for (let i = 0; i < 110; i++) game.tick(DT, idle());
    game.addLife();
    expect(game.power).toBe(CONFIG.protein.familyPowerSeconds);
    game.lives--;
    game.power = 0;
    game.addLife();
    expect(game.lives).toBe(CONFIG.protein.lives - 1);
    game.enemies = [];
    for (let i = 0; i < 110; i++) game.tick(DT, idle());
    expect(game.wave).toBe(2);
    expect(game.canUseHype).toBe(false);
    game.time += CONFIG.protein.familyCooldown;
    game.addLife();
    expect(game.lives).toBe(CONFIG.protein.lives);
    game.time += CONFIG.protein.familyCooldown;
    expect(game.canUseHype).toBe(false);
  });

  it('PROTEIN INVADERS: simultaneous lethal shots only kill the Mega Pizza boss once', () => {
    const protein = new Protein(1, 1);
    protein.wave = 4;
    protein.enemies = [];
    protein.boss = { x: 960, y: 230, hp: 1, maxHp: CONFIG.protein.bossHp, flash: 0, t: 0 };
    // Finish the wave intro before checking boss hits.
    for (let i = 0; i < 120; i++) protein.tick(DT, idle());
    protein.boss.hp = 1;
    protein.score = 0;
    protein.shots = [
      { x: protein.boss.x, y: protein.boss.y + 40, vx: 0 },
      { x: protein.boss.x + 10, y: protein.boss.y + 40, vx: 0 },
    ];
    protein.tick(DT, idle());
    expect(protein.status).toBe('won');
    expect(protein.boss.hp).toBe(0);
    expect(protein.score).toBe(3150);
  });

  it('BOBA RUSH: catching mascara smudges the screen without losing a life, and wiggling wipes it faster', () => {
    const still = new Boba(1, 2);
    const wiggle = new Boba(1, 2);
    for (const g of [still, wiggle]) {
      g.cupX = 960; // lane 2
      g.drops = [{ lane: 2, y: 878, kind: 'mascara', icon: '💄', warn: 0, spin: 0 }];
      g.tick(DT, idle());
      expect(g.lives).toBe(CONFIG.boba.lives);
      expect(g.mascara).toBeGreaterThan(0.95);
    }
    for (let i = 0; i < 60; i++) {
      still.tick(DT, idle());
      wiggle.tick(DT, { ...idle(), axis: i % 10 < 5 ? 1 : -1 });
    }
    expect(wiggle.mascara).toBeLessThan(still.mascara - 0.3);
  });

  it('PROTEIN INVADERS: hair buzzer covers the screen in hair without losing a life, and wiggling brushes it off faster', () => {
    const still = new Protein(1, 2);
    const wiggle = new Protein(1, 2);
    for (const g of [still, wiggle]) {
      g.x = 960;
      g.bombs = [{ x: 960, y: 920, vx: 0, vy: 295, icon: '💈', r: 24, hp: 0, goo: true }];
      g.tick(DT, idle());
      expect(g.lives).toBe(CONFIG.protein.lives);
      expect(g.hairSplat).toBeGreaterThan(0.95);
    }
    for (let i = 0; i < 60; i++) {
      still.tick(DT, idle());
      wiggle.tick(DT, { ...idle(), axis: i % 10 < 5 ? 1 : -1 });
    }
    expect(wiggle.hairSplat).toBeLessThan(still.hairSplat - 0.3);
  });

  it('PROTEIN INVADERS: waves progress 1 -> 2 -> 3 -> 4 (Mega Pizza boss)', () => {
    const protein = new Protein(1, 5);
    expect(protein.wave).toBe(1);
    expect(protein.boss).toBeNull();
    for (const expectedWave of [2, 3, 4]) {
      for (const e of protein.enemies) e.alive = false;
      for (let i = 0; i < 110; i++) protein.tick(DT, idle());
      expect(protein.wave).toBe(expectedWave);
    }
    expect(protein.boss).not.toBeNull();
    expect(protein.hud().goalLabel).toBe('BOSS WAVE');
    expect(protein.hud().goalValue).toBe('4 / 4');
  });

  it('BUZZER BEATER: clock starts at 35 seconds and defender arrives after 8s', () => {
    const hoops = new Hoops(1, 1);
    expect(hoops.timeLeft).toBe(35);
    hoops.timeLeft = 35 - 8.5;
    hoops.tick(DT, idle());
    expect(hoops.stage).toBe(1);
  });

  it('BUZZER BEATER: the phone waits through flight and cooldown before enabling the next shot', () => {
    const game = new Hoops(1, 3);
    expect(game.canShoot).toBe(true);
    game.tick(DT, { ...idle(), pressed: true });
    expect(game.canShoot).toBe(false);
    for (let i = 0; i < 180 && game.ball; i++) game.tick(DT, idle());
    expect(game.ball).toBeNull();
    expect(game.canShoot).toBe(false);
    for (let i = 0; i < 18; i++) game.tick(DT, idle());
    expect(game.canShoot).toBe(true);
  });

  it('BUZZER BEATER: the finishing basket stays at the winning rim and the result is final', () => {
    const game = new Hoops(1, 9);
    const rim = game.hoopX;
    game.points = game.target - 3;
    game.tick(DT, { ...idle(), pressed: true, pointer: Hoops.powerFor(rim) });
    for (let i = 0; i < 120 && game.status === 'playing'; i++) game.tick(DT, idle());
    expect(game.status).toBe('won');
    expect(game.hoopX).toBe(rim);
    expect(game.ball?.scored).toBe(true);
    const clock = game.timeLeft;
    game.addLife();
    game.tick(DT, { ...idle(), pressed: true });
    expect(game.timeLeft).toBe(clock);
    expect(game.points).toBe(game.target);
  });

  it('BUZZER BEATER: shooting way over the hoop sails past the backboard instead of bouncing in', () => {
    for (const power of [0.76, 0.85, 1]) {
      const hoops = new Hoops(1, 1);
      hoops.power = power;
      hoops.tick(DT, { ...idle(), pointer: power, pressed: true });
      for (let i = 0; i < 180 && hoops.ball; i++) hoops.tick(DT, idle());
      expect(hoops.points).toBe(0);
    }
  });

  it('BOBA RUSH: requires at least one boba pearl AND one matching fruit per order', () => {
    // Only pearls -> does not serve until a matching fruit is caught.
    const onlyPearls = new Boba(1, 1);
    onlyPearls.cupX = 960;
    for (let i = 0; i < onlyPearls.need; i++) {
      onlyPearls.drops = [{ lane: 2, y: 878, kind: 'pearl', icon: '⚫', warn: 0, spin: 0 }];
      onlyPearls.tick(DT, idle());
    }
    expect(onlyPearls.served).toBe(0);
    expect(onlyPearls.gotPearls).toBe(onlyPearls.need);
    expect(onlyPearls.gotFruits).toBe(0);
    onlyPearls.drops = [{ lane: 2, y: 878, kind: 'fruit', icon: onlyPearls.flavor, warn: 0, spin: 0 }];
    onlyPearls.tick(DT, idle());
    expect(onlyPearls.served).toBe(1);

    // Only fruits -> does not serve until a pearl is caught.
    const onlyFruits = new Boba(1, 1);
    onlyFruits.cupX = 960;
    for (let i = 0; i < onlyFruits.need; i++) {
      onlyFruits.drops = [{ lane: 2, y: 878, kind: 'fruit', icon: onlyFruits.flavor, warn: 0, spin: 0 }];
      onlyFruits.tick(DT, idle());
    }
    expect(onlyFruits.served).toBe(0);
    onlyFruits.drops = [{ lane: 2, y: 878, kind: 'pearl', icon: '⚫', warn: 0, spin: 0 }];
    onlyFruits.tick(DT, idle());
    expect(onlyFruits.served).toBe(1);
  });

  it('GUINEA-LYMPICS: Cody actively runs toward the player and poops replace gym bags', () => {
    const g = new Guinea(1, 3);
    const cody = g.things.find((t) => t.kind === 'cody');
    const poop = g.things.find((t) => t.kind === 'poop');
    expect(cody).toBeDefined();
    expect(poop).toBeDefined();
    // Advance until Cody is inside view and verify his course `at` actively decreases!
    const startAt = cody!.at;
    g.distance = startAt - 900;
    g.tick(DT, idle());
    expect(cody!.at).toBeLessThan(startAt);
  });

  it('HOMEWORK HAVOC: deck includes 12x12 math, Aubrey spelling, and Damian True/False', () => {
    const deck = makeHomeworkDeck(42);
    expect(deck.length).toBe(CONFIG.homework.questions);
    const damian = deck.find((q) => q.prompt.includes('Damian is the strongest'));
    expect(damian?.options[damian.answer]).toBe('TRUE');
    const spelling = deck.find((q) => q.mode === 'text');
    expect(spelling).toBeDefined();
    expect(isTextAnswerCorrect(spelling!, 'Aubrey')).toBe(true);
    expect(isTextAnswerCorrect(spelling!, '  aubrey  ')).toBe(true);
    expect(isTextAnswerCorrect(spelling!, 'Madi')).toBe(false);
    // Every multiple-choice question has a valid in-range answer index.
    for (const q of deck.filter((item) => item.mode === 'choice')) {
      expect(q.answer).toBeGreaterThanOrEqual(0);
      expect(q.answer).toBeLessThan(q.options.length);
    }
  });

  it('HOMEWORK HAVOC: retries generate completely different math questions while keeping Damian, Aubrey, and homework T/F', () => {
    const deck1 = makeHomeworkDeck(42);
    const seen = new Set(deck1.filter((q) => q.kind === 'math').map((q) => q.prompt));
    const deck2 = makeHomeworkDeck(99, seen);
    const math2 = deck2.filter((q) => q.kind === 'math').map((q) => q.prompt);
    expect(math2.length).toBe(5);
    for (const prompt of math2) {
      expect(seen.has(prompt)).toBe(false);
    }
    expect(deck2.some((q) => q.prompt.includes('Damian is the strongest'))).toBe(true);
    expect(deck2.some((q) => q.mode === 'text' && isTextAnswerCorrect(q, 'Aubrey'))).toBe(true);
    expect(deck2.some((q) => q.prompt.includes('extra homework'))).toBe(true);
  });
});

describe('who holds the controller', () => {
  it('the star plays; if their phone is away the other sibling can; with no phone it is the laptop', () => {
    expect(effectiveRoles('austin', { austin: true, maddy: true }).shooter).toBe('austin');
    expect(effectiveRoles('maddy', { austin: true, maddy: true }).shooter).toBe('maddy');
    expect(effectiveRoles('austin', { austin: false, maddy: true }).shooter).toBe('maddy');
    expect(effectiveRoles('maddy', { austin: false, maddy: false }).shooter).toBeNull();
  });

  it('the four rounds go Austin, Madi, Austin, Madi', () => {
    expect([1, 2, 3, 4].map((s) => GAMES[s as 1 | 2 | 3 | 4].star)).toEqual(['austin', 'maddy', 'austin', 'maddy']);
  });
});
