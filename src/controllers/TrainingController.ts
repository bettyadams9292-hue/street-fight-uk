/**
 * Training, out of Game.ts: a session on your home gym kit (the rep timing game while your fighter does the work,
 * working through the kit's routine) and pad drills at a fighting gym (the style's combinations on cue). The rules
 * live in training/gym.ts and training/styleGyms.ts and the games in ui/gymUI.ts; this is the wiring between them
 * and play. Game hands it what it needs as a small host, so nothing here reaches into Game's own state.
 */
import { STYLES } from '../data/styles';
import type { AreaId, Progress } from '../progress/Progress';
import type { StyleId } from '../styles/StyleData';
import { GYM_KIT, canTrain, finishSession, type TrainingActivity } from '../training/gym';
import { FIGHT_GYMS, canDrill, drillSet, finishDrill, nextRankNeeds, styleRank, type FightGym } from '../training/styleGyms';
import { DrillGame, RepGame } from '../ui/gymUI';
import type { World } from '../world/World';

/** How long each exercise in a gym routine lasts before the next. */
export const ROUTINE_SECONDS = 6;

export interface TrainingHost {
  progress(): Progress | null;
  world(): World | null;
  toast(text: string, kind: 'info' | 'cash' | 'warn' | 'item'): void;
  /** Put an element over the game (the timing game). */
  overlay(el: HTMLElement): void;
  setState(state: 'training'): void;
  /** Show or hide the touch controls for the state play is in. */
  touchControls(): void;
  /** Leave whatever screen is up and go back to play. */
  backToPlay(): void;
  /** Rebuild the area around you (a rank up changes your stats). */
  enterArea(area: AreaId, entry: string, opts: { at: { x: number; z: number }; carry: { health: number; stamina: number } | null }): void;
  save(): void;
}

export class TrainingController {
  constructor(private readonly host: TrainingHost) {}

  /** A session or drill is on. */
  get active(): boolean {
    return this.session !== null;
  }

  /** Each frame: the timing game, and the kit's routine (a few seconds an exercise) on your fighter. */
  update(dt: number): void {
    const sess = this.session;
    if (!sess) return;
    sess.game.update(dt);
    const player = this.host.world()?.player;
    if (sess.routine && sess.routine.length > 1 && player) {
      sess.clock = (sess.clock ?? 0) + dt;
      player.activity = sess.routine[Math.floor(sess.clock / ROUTINE_SECONDS) % sess.routine.length];
    }
  }

  private session: { game: RepGame | DrillGame; restore: { x: number; z: number; facing: 1 | -1 }; routine?: TrainingActivity[]; clock?: number } | null = null;

  /** Use a piece of home gym kit: the rep timing game while your fighter does the work. */
  startGymSession(kitId: string): void {
    const w = this.host.world();
    const p = this.host.progress();
    if (!w || !p || this.session) return;
    const kit = GYM_KIT[kitId];
    if (!kit) return;
    if (!p.save.gym.owned.includes(kitId)) return this.host.toast(`No ${kit.name.toLowerCase()} yet. PureGraft in Leisure Park sells them.`, 'warn');
    const can = canTrain(p, kit.trains);
    if (!can.ok) return this.host.toast(can.reason, 'warn');
    const f = w.player;
    const restore = { x: f.pos.x, z: f.pos.z, facing: f.facing };
    f.pos.x = kit.slot.x + kit.use.dx;
    f.pos.z = kit.slot.z + kit.use.dz;
    f.pos.y = kit.use.y ?? 0;
    f.facing = kit.use.facing;
    f.activity = kit.activity;
    const rank = p.save.upgrades[kit.trains];
    const game = new RepGame(kit, kit.name, kit.attribute, rank, 10, () => this.endTraining(), () => this.endTraining());
    this.session = { game, restore, routine: kit.routine, clock: 0 };
    this.host.setState('training');
    this.host.touchControls();
    this.host.overlay(game.el);
  }

  private endTraining(): void {
    const s = this.session;
    const w = this.host.world();
    const p = this.host.progress();
    if (!s || !w || !p) return;
    this.session = null;
    s.game.el.remove();
    const f = w.player;
    f.activity = null;
    f.pos = { x: s.restore.x, y: 0, z: s.restore.z };
    f.facing = s.restore.facing;
    this.host.backToPlay();
    if (s.game instanceof RepGame) {
      const kit = s.game.kit!;
      const r = finishSession(p, kit.trains, kit.perRep, kit.fatigue, s.game.grades);
      if (!r.ok) return;
      const perfect = s.game.grades.filter((g) => g === 'perfect').length;
      this.host.toast(`${kit.attribute}: +${r.xp} XP (${perfect} perfect)${r.rankedUp ? ` — RANK ${r.rank}!` : ` · ${r.toNext}/${r.needed} to rank ${r.rank + 1}`} · fatigue ${r.fatigue}%`, r.rankedUp ? 'cash' : 'item');
      // Rank ups change your stats: rebuild the fighter in place.
      if (r.rankedUp) this.host.enterArea(w.level.id as AreaId, 'start', { at: { x: f.pos.x, z: f.pos.z }, carry: w.carry() });
      else this.host.save();
    } else {
      const g = s.game;
      const gymId = this.drillGym!;
      const gym = FIGHT_GYMS.find((x) => x.id === gymId)!;
      const style = this.drillStyle!;
      if (!g.results.length) return;
      const r = finishDrill(p, style, g.results);
      const clean = g.results.filter((x) => x.clean).length;
      const need = nextRankNeeds(p, style);
      this.host.toast(`${STYLES[style].name} drill: ${clean}/${g.results.length} clean, +${r.xp} drill XP${need?.xp ? ` (${Math.min(r.total, need.xp)}/${need.xp} for rank ${need.rank})` : ''}. See ${gym.coach} to rank up.`, 'item');
      this.host.save();
    }
  }

  private drillGym: FightGym['id'] | null = null;
  private drillStyle: StyleId | null = null;

  /** Pad work at a fighting gym: throw the style's real combinations on cue. */
  startDrill(gymId: FightGym['id']): void {
    const w = this.host.world();
    const p = this.host.progress();
    if (!w || !p || this.session) return;
    const gym = FIGHT_GYMS.find((g) => g.id === gymId)!;
    // Drill your main style if it's taught here, otherwise the first one you know from this gym.
    const style = gym.styles.includes(p.save.styles.primary) && styleRank(p, p.save.styles.primary) > 0 ? p.save.styles.primary : gym.styles.find((st) => styleRank(p, st) > 0);
    if (!style) return this.host.toast(`Learn ${gym.styles.map((st) => STYLES[st].name).join(' or ')} from ${gym.coach} first`, 'warn');
    const can = canDrill(p, style);
    if (!can.ok) return this.host.toast(can.reason, 'warn');
    const combos = drillSet(style, styleRank(p, style), p.save.gym.sessions + (p.save.styleTraining[style]?.xp ?? 0));
    if (!combos.length) return;
    p.save.gym.sessions++;
    const f = w.player;
    const restore = { x: f.pos.x, z: f.pos.z, facing: f.facing };
    f.facing = 1;
    f.activity = 'bag';
    this.drillGym = gymId;
    this.drillStyle = style;
    const game = new DrillGame(combos, `${STYLES[style].name} pad drill`, () => this.endTraining());
    this.session = { game, restore };
    this.host.setState('training');
    this.host.overlay(game.el);
  }

  trainingKey(e: KeyboardEvent): void {
    const g = this.session?.game;
    if (!g) return;
    const k = e.code;
    if (k === 'Escape') g instanceof RepGame ? g.finish(true) : g.end();
    else if (g instanceof RepGame && (k === 'Space' || k === 'KeyE' || k === 'KeyU' || k === 'Enter')) g.press();
    else if (g instanceof DrillGame) {
      const map: Record<string, string> = { KeyJ: 'lp', KeyI: 'hp', KeyK: 'lk', KeyL: 'hk' };
      if (map[k]) g.input(map[k]);
      else return;
    } else return;
    e.preventDefault();
  }
}
