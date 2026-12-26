// The rules of the voyage: what each answer costs or earns. No screen code here.
import { MISSION_LENGTH, seeded } from "./questions";

/** 1 = right first time, 2 = right on the second try, 0 = not solved. */
export type Result = 0 | 1 | 2;

export interface Voyage {
  seed: number;
  results: Result[];
  hull: number;
  fuel: number;
  credits: number;
  days: number;
  crew: number;
  shields: boolean;
  plating: boolean;
  log: string[];
}

/** Solve this many of the 20 to complete the assignment. */
export const PASS_MARK = 14;
/** Stops where the ship docks and the captain can spend credits. */
export const PORTS = [5, 10, 15];
export const CREW = 40;

export const newVoyage = (seed: number): Voyage => ({
  seed,
  results: [],
  hull: 100,
  fuel: 100,
  credits: 0,
  days: 0,
  crew: CREW,
  shields: false,
  plating: false,
  log: [],
});

export const solved = (voyage: Voyage) => voyage.results.filter((result) => result > 0).length;
export const firstTry = (voyage: Voyage) => voyage.results.filter((result) => result === 1).length;

const limit = (value: number) => Math.max(0, Math.min(100, Math.round(value)));

/** Damage from one wrong answer. */
export function takeHit(voyage: Voyage, amount: number): Voyage {
  const damage = amount * (voyage.shields ? 0.5 : 1) * (voyage.plating ? 0.75 : 1);
  const hull = limit(voyage.hull - damage);
  if (hull > 0) return { ...voyage, hull };
  // Never a dead end: the ship limps on, and the hurt crew leave safely in a rescue pod.
  const hurt = Math.min(3, voyage.crew - 1);
  return {
    ...voyage,
    hull: 35,
    crew: voyage.crew - hurt,
    days: voyage.days + 6,
    log: [`The hull gave way. ${hurt} hurt crew left in a rescue pod, and repairs took 6 days.`, ...voyage.log],
  };
}

const EVENTS: { text: string; change: (voyage: Voyage) => Partial<Voyage> }[] = [
  { text: "You found a drifting fuel pod. Fuel +6.", change: (v) => ({ fuel: limit(v.fuel + 6) }) },
  { text: "Quiet night. The engineers patched the hull. Hull +6.", change: (v) => ({ hull: limit(v.hull + 6) }) },
  { text: "A passing trader bought your spare parts. Credits +10.", change: (v) => ({ credits: v.credits + 10 }) },
  { text: "Dust clogged the filters. You lost 2 days.", change: (v) => ({ days: v.days + 2 }) },
  { text: "The crew saw a comet with two tails.", change: () => ({}) },
  { text: "The ship's garden grew its first tomatoes.", change: () => ({}) },
  { text: "A fuel line leaked before anyone noticed. Fuel −5.", change: (v) => ({ fuel: Math.max(1, v.fuel - 5) }) },
  { text: "You passed an old probe, still sending its signal home.", change: () => ({}) },
];

/** Finish a stop: record the result, spend fuel, and see what the night brings. */
export function finishStop(voyage: Voyage, result: Result): Voyage {
  let next: Voyage = {
    ...voyage,
    results: [...voyage.results, result],
    credits: voyage.credits + (result === 1 ? 20 : result === 2 ? 10 : 0),
    days: voyage.days + (result === 0 ? 4 : 3),
    fuel: limit(voyage.fuel - (result === 0 ? 7 : 4)),
  };
  if (next.fuel === 0)
    next = {
      ...next,
      fuel: 15,
      days: next.days + 5,
      log: ["Out of fuel! You drifted on the solar sail for 5 days until a tanker helped.", ...next.log],
    };
  const random = seeded(voyage.seed * 31 + voyage.results.length);
  if (next.results.length < MISSION_LENGTH && random() < 0.45) {
    const event = EVENTS[Math.floor(random() * EVENTS.length)];
    next = { ...next, ...event.change(next), log: [event.text, ...next.log] };
  }
  return { ...next, log: next.log.slice(0, 12) };
}

export interface Offer {
  id: "repair" | "refuel" | "shields" | "plating";
  name: string;
  detail: string;
  price: number;
}

export const OFFERS: Offer[] = [
  { id: "repair", name: "Repair the hull", detail: "Hull +40", price: 40 },
  { id: "refuel", name: "Fill the tanks", detail: "Fuel +35", price: 40 },
  { id: "shields", name: "Stronger shields", detail: "Half the damage from now on", price: 60 },
  { id: "plating", name: "Gold hull plating", detail: "A quarter less damage, and it looks great", price: 60 },
];

export const canBuy = (voyage: Voyage, { id, price }: Offer) =>
  voyage.credits >= price &&
  !(id === "shields" && voyage.shields) &&
  !(id === "plating" && voyage.plating) &&
  !(id === "repair" && voyage.hull === 100) &&
  !(id === "refuel" && voyage.fuel === 100);

export function buy(voyage: Voyage, offer: Offer): Voyage {
  if (!canBuy(voyage, offer)) return voyage;
  const paid = { ...voyage, credits: voyage.credits - offer.price };
  switch (offer.id) {
    case "repair":
      return { ...paid, hull: limit(paid.hull + 40) };
    case "refuel":
      return { ...paid, fuel: limit(paid.fuel + 35) };
    case "shields":
      return { ...paid, shields: true };
    case "plating":
      return { ...paid, plating: true };
  }
}

const KEY = (lessonId: number) => `synapsis-mission-${lessonId}`;

export interface SavedMission {
  voyage: Voyage;
  mode: "game" | "questions";
}

/** Pick up where the learner left off. Anything unreadable simply starts fresh. */
export function loadMission(lessonId: number): SavedMission | null {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY(lessonId)) ?? "null") as SavedMission | null;
    if (!saved || !Array.isArray(saved.voyage?.results) || !Number.isInteger(saved.voyage.seed)) return null;
    if (saved.voyage.results.length >= MISSION_LENGTH) return null;
    return { mode: saved.mode === "questions" ? "questions" : "game", voyage: { ...newVoyage(saved.voyage.seed), ...saved.voyage } };
  } catch {
    return null;
  }
}

export function saveMission(lessonId: number, mission: SavedMission | null): void {
  try {
    if (mission) localStorage.setItem(KEY(lessonId), JSON.stringify(mission));
    else localStorage.removeItem(KEY(lessonId));
  } catch {
    // Private browsing: the mission still works, it just cannot be resumed.
  }
}
