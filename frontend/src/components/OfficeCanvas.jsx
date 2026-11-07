import { Maximize2, Minus, Plus, RotateCcw } from "lucide-react";
import PersonAvatar from "./PersonAvatar";

export default function OfficeCanvas({ people, position, audioRange = 22, onZoomIn, onZoomOut, onReset, onPersonClick }) {
  return (
    <section className="office-card">
      <div className="office-toolbar">
        <div className="office-title-group">
          <span className="live-dot" />
          <div><strong>Design Studio</strong><small>Main floor · Workspace 01</small></div>
        </div>
        <div className="map-toolbar-actions">
          <div className="map-legend"><span><i className="legend-green" /> Teammates</span><span><i className="legend-purple" /> You</span></div>
          <span className="toolbar-divider" />
          <button className="map-icon-button" title="Reset view" onClick={onReset}><RotateCcw size={16} /></button>
          <button className="map-icon-button" title="Fullscreen"><Maximize2 size={16} /></button>
        </div>
      </div>

      <div className="office-floor">
        <div className="floor-grid" />
        <div className="audio-range-ring" style={{ left: `${position?.x ?? 48}%`, top: `${position?.y ?? 62}%`, width: `${audioRange * 2}%` }} title={`Voice range: ${audioRange} units`} />
        <div className="floor-zone zone-meeting"><span className="zone-label">01 · MEETING ROOM</span><span className="zone-subtitle">Team discussions</span><div className="glass-wall" /><div className="meeting-table"><i /><i /><i /><i /><i /><i /></div></div>
        <div className="floor-zone zone-focus"><span className="zone-label">02 · FOCUS ZONE</span><span className="zone-subtitle">Heads-down work</span><div className="focus-desk"><i /><i /></div><div className="focus-desk second"><i /><i /></div></div>
        <div className="floor-zone zone-lounge"><span className="zone-label">03 · LOUNGE</span><span className="zone-subtitle">Take a break</span><div className="sofa"><i /><i /><i /></div><div className="coffee-table" /><div className="lounge-chair" /></div>
        <div className="floor-zone zone-workspace"><span className="zone-label">04 · OPEN WORKSPACE</span><span className="zone-subtitle">Shared desks</span><div className="work-desk desk-one"><i /><i /></div><div className="work-desk desk-two"><i /><i /></div><div className="work-desk desk-three"><i /><i /></div></div>
        <div className="floor-zone zone-collab"><span className="zone-label">05 · HUDDLE AREA</span><div className="huddle-table"><i /><i /><i /><i /></div></div>
        <div className="plant plant-a" aria-hidden="true">✿</div><div className="plant plant-b" aria-hidden="true">✿</div><div className="plant plant-c" aria-hidden="true">✿</div><div className="plant plant-d" aria-hidden="true">✿</div>
        <div className="room-divider divider-a" /><div className="room-divider divider-b" />
        {people.map((person) => <PersonAvatar key={person.id} person={person} isYou={person.isYou} onClick={() => onPersonClick?.(person)} />)}
        <div className="floor-caption"><span className="caption-key">⌘</span> Move with <b>W A S D</b> or arrow keys</div><div className="map-compass" aria-label="North direction">N<span>↑</span></div>
        <div className="zoom-controls">
          <button onClick={onZoomIn} aria-label="Zoom in"><Plus size={16} /></button>
          <button onClick={onZoomOut} aria-label="Zoom out"><Minus size={16} /></button>
        </div>
      </div>
      <div className="office-footer">
        <div className="footer-status"><span className="status-dot" /><span><strong>{people.length} people</strong> in this space</span></div>
        <div className="movement-keys"><span>W</span><span>A</span><span>S</span><span>D</span></div>
        <span className="footer-note">Your position is local preview</span>
      </div>
    </section>
  );
}
