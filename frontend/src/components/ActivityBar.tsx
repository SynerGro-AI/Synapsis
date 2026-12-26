import type { Track } from "../api";
import { useI18n } from "../i18n";

interface ActivityBarProps {
  tracks: Track[];
  /** Track ids that actually have lessons authored. */
  liveTracks: Set<string>;
  activeTrack: string;
  view: "workspace" | "transcript";
  onSelectTrack: (id: string) => void;
  onOpenTranscript: () => void;
  /** Opens the 20-question game; left out when there is none. */
  onOpenGame?: () => void;
  gameOpen: boolean;
}

export default function ActivityBar({
  tracks,
  liveTracks,
  activeTrack,
  view,
  onSelectTrack,
  onOpenTranscript,
  onOpenGame,
  gameOpen,
}: ActivityBarProps) {
  const { t: translate } = useI18n();
  return (
    <nav className="activity-bar">
      {onOpenGame && (
        <button className={`activity-game${gameOpen ? " active" : ""}`} onClick={onOpenGame} title="Play the space game">
          <span aria-hidden="true">🚀</span>
          Play
        </button>
      )}
      <div className="activity-tracks">
        {tracks.map((t) => {
          const live = liveTracks.has(t.id);
          const active = view === "workspace" && activeTrack === t.id;
          return (
            <button
              key={t.id}
              className={`activity-btn${active ? " active" : ""}${live ? "" : " soon"}`}
              style={active ? { color: t.accent, borderColor: t.accent } : undefined}
              onClick={() => onSelectTrack(t.id)}
              title={live ? t.name : `${t.name} — ${translate("comingSoon").toLowerCase()}`}
            >
              <span className="activity-icon">{t.icon}</span>
              {!live && <span className="soon-dot" />}
            </button>
          );
        })}
      </div>
      <button
        className={`activity-btn transcript${view === "transcript" ? " active" : ""}`}
        onClick={onOpenTranscript}
        title={translate("transcriptBadges")}
      >
        <span className="activity-icon">🎓</span>
      </button>
    </nav>
  );
}
