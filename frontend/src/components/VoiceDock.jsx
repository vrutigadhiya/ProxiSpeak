import {
  Headphones,
  Mic,
  MicOff,
  Volume2,
  Wifi,
  VolumeX,
} from "lucide-react";

export default function VoiceDock({
  micOn,
  onToggleMic,
  onEnableAudio,
  audioEnabled,
  audioStatus,
  micError,
  nearbyCount = 0,
  range = 12,
  onRangeChange,
  status,
}) {
  return (
    <section className="audio-dock" aria-label="Voice controls">
      <div className="dock-status">
        <span className="dock-wave"><Volume2 size={18} /></span>
        <div>
          <strong>Proximity voice</strong>
          <small title={audioStatus}>{audioStatus}</small>
        </div>
      </div>

      <div className="dock-actions">
        <button
          type="button"
          className={`mic-button ${micOn ? "mic-active" : ""}`}
          onClick={onToggleMic}
          aria-pressed={micOn}
        >
          {micOn ? <Mic size={17} /> : <MicOff size={17} />}
          {micOn ? "Mic on" : "Enable mic"}
        </button>

        <button
          type="button"
          className={`headphone-button ${audioEnabled ? "audio-unlocked" : ""}`}
          onClick={onEnableAudio}
          title={audioEnabled ? "Speaker playback is enabled" : "Enable speaker playback"}
          aria-label={audioEnabled ? "Speaker playback enabled" : "Enable speaker playback"}
        >
          {audioEnabled ? <Volume2 size={18} /> : <VolumeX size={18} />}
          <span className="audio-button-label">{audioEnabled ? "Audio on" : "Enable audio"}</span>
        </button>
      </div>

      <label className="range-control">
        <span>Range <strong>{range}%</strong></span>
        <input
          type="range"
          min="5"
          max="25"
          step="1"
          value={range}
          onChange={(event) => onRangeChange?.(Number(event.target.value))}
          aria-label="Voice range"
        />
        <small>{nearbyCount} nearby</small>
      </label>

      <div className="dock-network" title={`Connection: ${status}`}>
        <Wifi size={15} />
        <span>{status}</span>
      </div>

      {micError && <p className="voice-error" role="alert">{micError}</p>}
    </section>
  );
}
