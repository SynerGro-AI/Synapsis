import { useEffect, useRef } from "react";
import { PART_LABELS, type PartType, type PlacedPart, type Terminal, type Wire } from "../circuit/engine";
import { useI18n } from "../i18n";

// Finger-friendly replacements for dragging on the circuit: board pins sit about
// 6px apart, far below what a fingertip can hit, so touch users pick from buttons.

interface PartsShelfProps {
  palette: PartType[];
  parts: PlacedPart[];
  onAdd: (type: PartType) => void;
  onRemove: (id: string) => void;
}

export function PartsShelf({ palette, parts, onAdd, onRemove }: PartsShelfProps) {
  const { t } = useI18n();
  return (
    <div className="parts-shelf">
      {palette.map((type) => {
        const placed = parts.filter((part) => part.type === type);
        return (
          <div key={type} className={`shelf-item${placed.length ? " placed" : ""}`}>
            <button type="button" className="shelf-add" onClick={() => onAdd(type)}>
              <strong>+ {PART_LABELS[type]}</strong>
              <span>{placed.length ? `✓ ${t("partsAdded", { count: placed.length })}` : t("tapToAdd")}</span>
            </button>
            {placed.length > 0 && (
              <button
                type="button"
                className="shelf-remove"
                onClick={() => onRemove(placed[placed.length - 1].id)}
                aria-label={t("removePart", { part: PART_LABELS[type] })}
              >
                −
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}

const isBoard = (type: PartType | "uno") => type === "uno" || type === "pi";

/** What is printed beside the pin: boards repeat pins as "GND.1", "GND.2". */
function pinLabel(type: PartType | "uno", pin: string): string {
  if (isBoard(type)) return pin.replace(/\.\d+$/, "");
  if (type === "led") return pin === "A" ? "A (+)" : pin === "C" ? "C (−)" : pin;
  return pin;
}

interface PinChoice {
  label: string;
  pins: string[];
}

function pinGroups(type: PartType | "uno", pins: string[]): { key: "digital" | "power" | "analog" | null; choices: PinChoice[] }[] {
  const byLabel = new Map<string, string[]>();
  for (const pin of pins) {
    const label = pinLabel(type, pin);
    byLabel.set(label, [...(byLabel.get(label) ?? []), pin]);
  }
  const choices = [...byLabel].map(([label, same]) => ({ label, pins: same }));
  if (!isBoard(type)) return [{ key: null, choices }];
  const number = (choice: PinChoice) => Number(choice.label.replace(/\D/g, ""));
  const pick = (pattern: RegExp) => choices.filter((choice) => pattern.test(choice.label));
  return [
    { key: "digital" as const, choices: pick(/^(GPIO)?\d+$/).sort((a, b) => number(a) - number(b)) },
    { key: "power" as const, choices: pick(/^(GND|5V|3\.3V|3V3|VIN)$/) },
    { key: "analog" as const, choices: pick(/^A\d$/).sort((a, b) => number(a) - number(b)) },
  ].filter((group) => group.choices.length);
}

const sameTerminal = (a: Terminal, b: Terminal) => a.part === b.part && a.pin === b.pin;
const joins = (wire: Wire, a: Terminal, b: Terminal) =>
  (sameTerminal(wire.from, a) && sameTerminal(wire.to, b)) || (sameTerminal(wire.from, b) && sameTerminal(wire.to, a));

interface WirePickerProps {
  /** Wireable parts, board first. */
  parts: { id: string; type: PartType | "uno" }[];
  pinsOf: (id: string) => string[];
  wires: Wire[];
  from: Terminal | null;
  activePart: string | null;
  lastWire: Wire | null;
  onPart: (id: string | null) => void;
  onFrom: (terminal: Terminal | null) => void;
  onConnect: (wire: Wire) => void;
  onRemoveWire: (index: number) => void;
}

export function WirePicker({
  parts,
  pinsOf,
  wires,
  from,
  activePart,
  lastWire,
  onPart,
  onFrom,
  onConnect,
  onRemoveWire,
}: WirePickerProps) {
  const { t } = useI18n();
  const pickerRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    pickerRef.current?.scrollTo(0, 0);
  }, [activePart, from, lastWire]);
  const typeOf = (id: string) => parts.find((part) => part.id === id)?.type ?? "uno";
  const partName = (id: string) => (id === "uno" ? "Arduino" : id);
  const name = (terminal: Terminal) => `${partName(terminal.part)} ${pinLabel(typeOf(terminal.part), terminal.pin)}`;
  const active = parts.find((part) => part.id === activePart);

  const prompt = from
    ? active
      ? t("wireEndPin", { from: name(from), part: partName(active.id) })
      : t("wireEnd", { from: name(from) })
    : active
      ? t("wireStartPin", { part: partName(active.id) })
      : lastWire
        ? `✓ ${t("wireConnected", { from: name(lastWire.from), to: name(lastWire.to) })}`
        : t("wireStart");

  function choose(choice: PinChoice) {
    if (!active) return;
    // Boards have several identical GND/5V pins: use a free one, like a real build.
    const used = (pin: string) =>
      wires.some((wire) => [wire.from, wire.to].some((end) => sameTerminal(end, { part: active.id, pin })));
    const terminal = { part: active.id, pin: choice.pins.find((pin) => !used(pin)) ?? choice.pins[0] };
    if (from) onConnect({ from, to: terminal });
    else onFrom(terminal);
  }

  const isBlocked = (choice: PinChoice) =>
    !!from &&
    !!active &&
    choice.pins.some((pin) => {
      const end = { part: active.id, pin };
      return sameTerminal(from, end) || wires.some((wire) => joins(wire, from, end));
    });

  if (parts.length < 2 && !wires.length) return <p className="wire-picker wire-empty">{t("addPartsFirst")}</p>;

  return (
    <div className="wire-picker" ref={pickerRef}>
      <div className="wire-prompt">
        <p role="status">{prompt}</p>
        {(from || active) && (
          <button
            type="button"
            onClick={() => {
              onFrom(null);
              onPart(null);
            }}
          >
            {t("cancel")}
          </button>
        )}
      </div>

      <div className="part-chips">
        {parts.map((part) => (
          <button
            type="button"
            key={part.id}
            className={part.id === activePart ? "active" : ""}
            aria-pressed={part.id === activePart}
            onClick={() => onPart(part.id)}
          >
            {partName(part.id)}
          </button>
        ))}
      </div>

      {active &&
        pinGroups(active.type, pinsOf(active.id)).map((group) => (
          <div key={group.key ?? "pins"} className="pin-group">
            {group.key && <span>{t(group.key === "digital" ? "pinsDigital" : group.key === "power" ? "pinsPower" : "pinsAnalog")}</span>}
            <div className="pin-grid">
              {group.choices.map((choice) => (
                <button
                  type="button"
                  key={choice.label}
                  className={from?.part === active.id && choice.pins.includes(from.pin) ? "active" : ""}
                  disabled={isBlocked(choice)}
                  onClick={() => choose(choice)}
                >
                  {choice.label}
                </button>
              ))}
            </div>
          </div>
        ))}

      {!active && wires.length > 0 && (
        <ul className="wire-list" aria-label={t("wires")}>
          {wires.map((wire, index) => (
            <li key={`${name(wire.from)}-${name(wire.to)}-${index}`}>
              <span>
                {name(wire.from)} → {name(wire.to)}
              </span>
              <button
                type="button"
                onClick={() => onRemoveWire(index)}
                aria-label={t("removeWire", { from: name(wire.from), to: name(wire.to) })}
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
