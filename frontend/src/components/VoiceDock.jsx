import { Headphones, Mic, MicOff, Volume2, Wifi } from "lucide-react";

export default function VoiceDock({
  micOn,
  onToggleMic,
  status,
  range = 22,
  onRangeChange,
  volume = 80,
  onVolumeChange,
  nearbyCount = 0,
  audioState = "Microphone is off",
}) {
  return (
    <div className="audio-dock" aria-label="Proximity voice controls">
      <div className="dock-status">
        <span className="dock-wave"><Volume2 size={18} /></span>
        <div>
          <strong>Proximity voice</strong>
          <small>{micOn ? `${nearbyCount} teammate(s) in range` : audioState}</small>
        </div>
      </div>
      <span className="dock-separator" />
      <button type="button" className={`mic-button ${micOn ? "mic-active" : ""}`} onClick={onToggleMic}>
        {micOn ? <Mic size={17} /> : <MicOff size={17} />}
        {micOn ? "Mic on" : "Enable mic"}
      </button>
      <label className="audio-range-control">
        <span>Range <b>{range}</b></span>
        <input aria-label="Voice range" type="range" min="5" max="45" step="1" value={range} onChange={(event) => onRangeChange?.(Number(event.target.value))} />
      </label>
      <label className="audio-volume-control" title="Speaker volume">
        <Headphones size={16} />
        <input aria-label="Speaker volume" type="range" min="0" max="100" step="5" value={volume} onChange={(event) => onVolumeChange?.(Number(event.target.value))} />
      </label>
      <span className="dock-separator dock-last-separator" />
      <div className="dock-network"><Wifi size={15} /><span>{status}</span></div>
    </div>
  );
}
