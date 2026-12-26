import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Lesson } from "../api";
import { MISSION_LENGTH, isRight, makeQuestions, reach, readNumber, type Action } from "../mission/questions";
import { Sounds } from "../mission/sounds";
import type { Stage } from "../mission/stage";
import {
  CREW,
  OFFERS,
  PASS_MARK,
  PORTS,
  buy,
  canBuy,
  finishStop,
  firstTry,
  loadMission,
  newVoyage,
  saveMission,
  solved,
  takeHit,
  type Result,
  type Voyage,
} from "../mission/voyage";
import { isTouchDevice } from "../useCompactLayout";

interface MissionProps {
  lesson: Lesson;
  completed: boolean;
  onComplete: (id: number) => void;
  onOpenLesson: (id: number) => void;
}

type Mode = "game" | "questions";
type Step = "start" | "ask" | "acting" | "result" | "port" | "end";

const ACTION_WORDS: Record<Action, { button: string; busy: string; yes: string; no: string }> = {
  aim: { button: "Fire", busy: "Torpedo away…", yes: "Direct hit!", no: "Missed! It hit back." },
  jump: { button: "Jump", busy: "Jumping…", yes: "Perfect jump!", no: "Off course! That was a rough landing." },
  power: { button: "Engage", busy: "Powering up…", yes: "Systems holding!", no: "The systems failed, and the ship took damage." },
  cargo: { button: "Load", busy: "Loading…", yes: "All cargo aboard!", no: "Wrong order! Some pods drifted away." },
};

const newSeed = () => 1 + Math.floor(Math.random() * 2_000_000_000);
const canDraw3D = () => {
  try {
    return Boolean(document.createElement("canvas").getContext("webgl2"));
  } catch {
    return false;
  }
};

export default function Mission({ lesson, completed, onComplete, onOpenLesson }: MissionProps) {
  const [resumed] = useState(() => loadMission(lesson.id));
  const [mode, setMode] = useState<Mode>(resumed?.mode ?? "game");
  const [voyage, setVoyage] = useState<Voyage>(() => resumed?.voyage ?? newVoyage(newSeed()));
  const [step, setStep] = useState<Step>("start");
  const [typed, setTyped] = useState("");
  const [tries, setTries] = useState(0);
  const [note, setNote] = useState("");
  const [result, setResult] = useState<Result>(1);
  const [sound, setSound] = useState(true);
  const [loading, setLoading] = useState(false);
  const [has3D] = useState(canDraw3D);

  const questions = useMemo(() => makeQuestions(voyage.seed), [voyage.seed]);
  const at = Math.min(voyage.results.length, MISSION_LENGTH - 1);
  // While a result is showing, the stop is already counted, so look one back.
  const shown = step === "result" ? voyage.results.length - 1 : at;
  const question = questions[Math.max(0, shown)];
  const words = ACTION_WORDS[question.action];
  const playing = mode === "game";

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<Stage | null>(null);
  const soundsRef = useRef<Sounds | null>(null);
  const boxRef = useRef<HTMLInputElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const here = { seed: voyage.seed, stop: at, action: questions[at].action, target: questions[at].target, plating: voyage.plating };
  const placeRef = useRef(here);
  useEffect(() => {
    placeRef.current = here;
  });

  // The 3D library is large, so it is only fetched once someone chooses the game.
  const wants3D = playing && has3D && step !== "start";
  useEffect(() => {
    if (!wants3D) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    let stopped = false;
    let observer: ResizeObserver | null = null;
    setLoading(true);
    import("../mission/stage")
      .then(({ Stage }) => {
        if (stopped) return;
        const stage = new Stage(canvas, {
          light: isTouchDevice,
          still: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
          onSound: (name) => soundsRef.current?.play(name),
          onLost: () => {
            setMode("questions");
            setStep((now) => (now === "acting" ? "ask" : now));
          },
        });
        stageRef.current = stage;
        const { seed, stop, action, target, plating } = placeRef.current;
        stage.setStop(seed, stop, action, target);
        stage.setUpgrades({ plating });
        const frame = canvas.parentElement!;
        const dock = frame.parentElement!.querySelector<HTMLElement>(".mission-dock")!;
        const fit = () => {
          const under = frame.getBoundingClientRect().bottom - dock.getBoundingClientRect().top;
          stage.resize(frame.clientWidth, frame.clientHeight, Math.max(0, under));
        };
        observer = new ResizeObserver(fit);
        observer.observe(frame);
        observer.observe(dock);
        fit();
        setLoading(false);
      })
      .catch(() => {
        // Old phone or blocked graphics: carry on with the same questions.
        if (stopped) return;
        setLoading(false);
        setMode("questions");
      });
    return () => {
      stopped = true;
      observer?.disconnect();
      stageRef.current?.dispose();
      stageRef.current = null;
    };
  }, [wants3D]);

  // On a phone the mission fills the screen: bring it to the top, and keep it there when
  // the keyboard slides over the page.
  const under = step !== "start";
  useEffect(() => {
    if (!under) return;
    const settle = () => requestAnimationFrame(() => rootRef.current?.scrollIntoView({ block: "start" }));
    settle();
    const viewport = window.visualViewport;
    viewport?.addEventListener("resize", settle);
    return () => viewport?.removeEventListener("resize", settle);
  }, [under, mode]);

  useEffect(() => () => soundsRef.current?.close(), []);
  useEffect(() => {
    if (soundsRef.current) soundsRef.current.enabled = sound;
  }, [sound]);
  useEffect(() => {
    stageRef.current?.setUpgrades({ plating: voyage.plating });
  }, [voyage.plating]);
  useEffect(() => {
    if (voyage.results.length) saveMission(lesson.id, voyage.results.length < MISSION_LENGTH ? { voyage, mode } : null);
  }, [lesson.id, voyage, mode]);
  useEffect(() => {
    // On a phone this would pop the keyboard up over the question.
    if (step === "ask" && !isTouchDevice) boxRef.current?.focus();
  }, [step, shown, tries]);

  const passed = solved(voyage) >= PASS_MARK;
  useEffect(() => {
    if (step === "end" && passed) onComplete(lesson.id);
  }, [step, passed, lesson.id, onComplete]);

  const begin = (choice: Mode, fresh: boolean) => {
    if (fresh) setVoyage(newVoyage(newSeed()));
    setMode(choice);
    setTyped("");
    setTries(0);
    setNote("");
    if (choice === "game") {
      soundsRef.current ??= new Sounds();
      soundsRef.current.enabled = sound;
      soundsRef.current.start();
    }
    setStep("ask");
  };

  const goOn = useCallback(() => {
    setTyped("");
    setTries(0);
    setNote("");
    const done = voyage.results.length;
    if (done >= MISSION_LENGTH) {
      setStep("end");
      if (passed) void stageRef.current?.arriveHome();
      return;
    }
    const docking = playing && PORTS.includes(done) && step !== "port";
    // At a port the station is outside; the next problem comes into view on leaving.
    stageRef.current?.goTo(done, docking ? "cargo" : questions[done].action, questions[done].target);
    setStep(docking ? "port" : "ask");
  }, [passed, playing, questions, step, voyage.results.length]);

  const answer = async () => {
    const value = readNumber(typed);
    if (value === null) {
      setNote("Type a number, like 12, −5 or 0.75.");
      return;
    }
    const right = isRight(question, value);
    const [score, before] = [right ? ((tries + 1) as Result) : 0, voyage];
    if (playing && stageRef.current) {
      boxRef.current?.blur();
      setNote("");
      setStep("acting");
      await stageRef.current.act(right ? 1 : reach(question, value), right);
    }
    let next = before;
    if (!right && playing) next = takeHit(next, tries === 0 ? 10 : 14);
    if (!right && tries === 0) {
      setVoyage(next);
      setTries(1);
      const way = value > question.answer ? "Too high" : "Too low";
      setNote(`${playing ? `${words.no} ` : ""}${way}. ${question.hint}`);
      setStep("ask");
      boxRef.current?.select();
      return;
    }
    setResult(score);
    setVoyage(finishStop(next, score));
    setStep("result");
  };

  const start = step === "start";
  const progress = (
    <div className="mission-progress" role="img" aria-label={`Question ${shown + 1} of ${MISSION_LENGTH}. ${solved(voyage)} solved.`}>
      {questions.map((_, i) => {
        const done = voyage.results[i];
        const look = done === undefined ? (i === shown ? "now" : "") : done === 1 ? "first" : done === 2 ? "second" : "missed";
        return <i key={i} className={look} />;
      })}
    </div>
  );

  if (start) {
    const left = MISSION_LENGTH - voyage.results.length;
    return (
      <div className="mission mission-start" ref={rootRef}>
        <div className="mission-brief">
          <p className="mission-kicker">20-question assignment</p>
          <h2>{lesson.title}</h2>
          <p>{lesson.description}</p>
          <p>
            You get two tries at each question, and you see how to solve it either way. Solve {PASS_MARK} of the {MISSION_LENGTH} to
            finish. The numbers are different every time.
          </p>
          {resumed && voyage.results.length > 0 ? (
            <div className="mission-choices">
              <button type="button" className="mission-main-button" onClick={() => begin(mode, false)}>
                Carry on: {left} question{left === 1 ? "" : "s"} left
              </button>
              <button type="button" onClick={() => begin(mode === "game" ? "questions" : "game", false)}>
                {mode === "game" ? "Carry on without the game" : "Carry on in the game"}
              </button>
              <button type="button" onClick={() => begin(mode, true)}>
                Start again with new numbers
              </button>
            </div>
          ) : (
            <div className="mission-choices">
              {has3D && (
                <button type="button" className="mission-main-button" onClick={() => begin("game", false)}>
                  <strong>🚀 Play the game</strong>
                  <span>You are the captain. Your answers fly the ship.</span>
                </button>
              )}
              <button type="button" className={has3D ? "" : "mission-main-button"} onClick={() => begin("questions", false)}>
                <strong>📝 Just the 20 questions</strong>
                <span>The same questions and the same credit, without the game.</span>
              </button>
            </div>
          )}
          {completed && <p className="mission-done-note">✓ You have already finished this assignment. Play again as often as you like.</p>}
        </div>
      </div>
    );
  }

  const missed = [...new Map(questions.filter((_, i) => voyage.results[i] !== 1).map((q) => [q.lesson, q.topic])).entries()];

  const panel =
    step === "end" ? (
      <section className="mission-panel mission-report">
        <h2>{playing ? (passed ? "You reached New Harbor!" : "The Meridian needs more practice") : passed ? "Assignment finished!" : "Not quite there yet"}</h2>
        <p className="mission-score">
          <strong>{solved(voyage)}</strong> of {MISSION_LENGTH} solved, <strong>{firstTry(voyage)}</strong> on the first try
        </p>
        {playing && (
          <p>
            {voyage.days} days in space. {voyage.crew} of {CREW} crew aboard. Hull at {voyage.hull}%.
          </p>
        )}
        {!passed && <p>You need {PASS_MARK} to finish. Look at the lessons below, then try again with new numbers.</p>}
        {missed.length > 0 && (
          <>
            <h3>Worth another look</h3>
            <ul className="mission-missed">
              {missed.map(([id, topic]) => (
                <li key={id}>
                  <button type="button" onClick={() => onOpenLesson(id)}>
                    {topic}
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
        <div className="mission-buttons">
          <button type="button" className="mission-main-button" onClick={() => begin(mode, true)}>
            {playing ? "Fly again with new numbers" : "Try again with new numbers"}
          </button>
        </div>
      </section>
    ) : step === "port" ? (
      <section className="mission-panel mission-port">
        <h2>Port {PORTS.indexOf(voyage.results.length) + 1} of {PORTS.length}</h2>
        <p>
          You have <strong>{voyage.credits} credits</strong>. Right answers earn more.
        </p>
        <div className="mission-offers">
          {OFFERS.map((offer) => {
            const owned = (offer.id === "shields" && voyage.shields) || (offer.id === "plating" && voyage.plating);
            return (
              <button type="button" key={offer.id} disabled={!canBuy(voyage, offer)} onClick={() => setVoyage(buy(voyage, offer))}>
                <strong>{offer.name}</strong>
                <span>{offer.detail}</span>
                <em>{owned ? "✓ Fitted" : `${offer.price} credits`}</em>
              </button>
            );
          })}
        </div>
        <div className="mission-buttons">
          <button type="button" className="mission-main-button" onClick={goOn}>
            Set off →
          </button>
        </div>
      </section>
    ) : step === "result" ? (
      <section className={`mission-panel mission-result ${result ? "right" : "wrong"}`} role="status">
        <h2>
          {result ? (playing ? words.yes : "Right!") : "Here is how to solve it"}
          <small>
            {" "}
            The answer is {String(question.answer).replace("-", "−")}
            {question.unit ? ` ${question.unit}` : ""}.
          </small>
        </h2>
        {!result && <p className="mission-question">{question.text}</p>}
        <ol className="mission-steps">
          {question.steps.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ol>
        <div className="mission-buttons">
          <button type="button" className="mission-main-button" onClick={goOn} autoFocus={!isTouchDevice}>
            {voyage.results.length >= MISSION_LENGTH ? "See how you did →" : playing ? "Next stop →" : "Next question →"}
          </button>
          {!result && (
            <button type="button" onClick={() => onOpenLesson(question.lesson)}>
              Open the lesson
            </button>
          )}
        </div>
      </section>
    ) : (
      <form
        className="mission-panel"
        onSubmit={(event) => {
          event.preventDefault();
          if (step === "ask") void answer();
        }}
      >
        <p className="mission-question">{question.text}</p>
        {note && (
          <p className="mission-note" role="status">
            {note}
          </p>
        )}
        <div className="mission-entry">
          <input
            ref={boxRef}
            type="text"
            aria-label="Your answer"
            placeholder={question.unit ? `Answer in ${question.unit}` : "Your answer"}
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="go"
            value={typed}
            readOnly={step === "acting"}
            onChange={(event) => setTyped(event.target.value)}
          />
          <button type="submit" className="mission-main-button" disabled={step === "acting" || loading}>
            {playing ? words.button : "Check"}
          </button>
        </div>
        {step === "acting" && <p className="mission-busy">{words.busy}</p>}
      </form>
    );

  return (
    <div className={`mission ${playing ? "mission-game" : "mission-plain"} at-${step}`} ref={rootRef}>
      {playing && (
        <div className="mission-view">
          <canvas ref={canvasRef} aria-hidden="true" />
          {loading && <p className="mission-loading">Starting the engines…</p>}
          <div className="mission-gauges">
            <Gauge name="Hull" value={voyage.hull} />
            <Gauge name="Fuel" value={voyage.fuel} />
            <span className="mission-credits">
              <b>{voyage.credits}</b> credits
            </span>
            <span className="mission-day">Day {voyage.days + 1}</span>
          </div>
          <div className="mission-tools">
            <button type="button" onClick={() => setSound(!sound)} aria-pressed={sound} aria-label={sound ? "Turn sound off" : "Turn sound on"}>
              {sound ? "🔊" : "🔇"}
            </button>
            {step === "ask" && (
              <button type="button" onClick={() => setMode("questions")}>
                Just the questions
              </button>
            )}
          </div>
          {voyage.log[0] && step === "ask" && tries === 0 && <p className="mission-log">Ship's log: {voyage.log[0]}</p>}
        </div>
      )}
      <div className="mission-dock">
        <div className="mission-count">
          <span>
            {step === "end" ? "Finished" : playing ? `Stop ${shown + 1} of ${MISSION_LENGTH}` : `Question ${shown + 1} of ${MISSION_LENGTH}`}
          </span>
          {progress}
          {!playing && has3D && step === "ask" && (
            <button type="button" className="mission-switch" onClick={() => begin("game", false)}>
              🚀 Play the game instead
            </button>
          )}
        </div>
        {panel}
      </div>
    </div>
  );
}

function Gauge({ name, value }: { name: string; value: number }) {
  return (
    <span className={`mission-gauge${value <= 30 ? " low" : ""}`} role="img" aria-label={`${name} ${value} percent`}>
      {name}
      <i>
        <b style={{ width: `${value}%` }} />
      </i>
      {value}%
    </span>
  );
}
