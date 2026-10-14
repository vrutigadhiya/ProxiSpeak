import { Headphones, Mic, MicOff, Volume2, Wifi } from "lucide-react";

export default function VoiceDock({ micOn, onToggleMic, status }) {
  return (
    <div className="audio-dock">
      <div className="dock-status"><span className="dock-wave"><Volume2 size={18} /></span><div><strong>Voice controls</strong><small>{micOn ? "Mic enabled · local UI only" : "Your microphone is muted"}</small></div></div>
      <span className="dock-separator" />
      <button className={`mic-button ${micOn ? "mic-active" : ""}`} onClick={onToggleMic}>
        {micOn ? <Mic size={17} /> : <MicOff size={17} />}{micOn ? "Mic on" : "Enable mic"}
      </button>
      <button className="headphone-button" aria-label="Headphone settings"><Headphones size={18} /></button>
      <span className="dock-separator dock-last-separator" />
      <div className="dock-network"><Wifi size={15} /><span>{status}</span></div>
    </div>
  );
}
