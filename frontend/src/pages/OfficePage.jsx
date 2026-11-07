import { AudioLines, Users, Zap } from "lucide-react";
import OfficeCanvas from "../components/OfficeCanvas";
import StatCard from "../components/StatCard";
import GroupChat from "../components/GroupChat";

export default function OfficePage({
  people = [],
  position,
  canvasRef,
  audioRange,
  micOn,
  nearbyCount,
  onMoveTo,
  teamMemberCount = 0,
  onZoomIn,
  onZoomOut,
  onReset,
  onPersonClick,
}) {
  // Count users currently connected to the office.
  const onlineCount = people.filter(
    (person) => person.online === true
  ).length;

  // Count users whose microphones are enabled.
  // This is a microphone-status count, not a voice-session count.
  const microphoneCount = people.filter(
    (person) =>
      person.online === true && person.micOn === true
  ).length;

  return (
    <div className="page-content">
      {/* Real workspace statistics */}
      <div className="stats-grid">
        <StatCard
          icon={Users}
          label="Team members"
          value={String(teamMemberCount)}
          detail="Registered users"
          tone="purple"
        />

        <StatCard
          icon={Zap}
          label="Online right now"
          value={String(onlineCount).padStart(2, "0")}
          detail="Currently connected"
          tone="green"
        />

        <StatCard
          icon={AudioLines}
          label="Microphones on"
          value={String(microphoneCount).padStart(2, "0")}
          detail="Online users with mic enabled"
          tone="orange"
        />
      </div>

      {/* Virtual office */}
      <OfficeCanvas
        people={people}
        position={position}
        canvasRef={canvasRef}
        audioRange={audioRange}
        micOn={micOn}
        nearbyCount={nearbyCount}
        onMoveTo={onMoveTo}
        onZoomIn={onZoomIn}
        onZoomOut={onZoomOut}
        onReset={onReset}
        onPersonClick={onPersonClick}
      />

      {/* Live workspace activity */}
      <div className="below-grid">
        <section className="tip-card">
          <div className="tip-art">
            <AudioLines size={25} />
          </div>

          <div>
            <span className="card-kicker">
              WORKSPACE TIP
            </span>

            <h3>Connect with your teammates.</h3>

            <p>
              See who is online and move around the
              virtual office to interact with your team.
            </p>
          </div>

          <span className="tip-spark">✦</span>
        </section>

        <section className="activity-card">
          <div className="section-heading">
            <div>
              <span className="card-kicker">
                LIVE ACTIVITY
              </span>

              <h3>Who's online</h3>
            </div>

            <span>{onlineCount} online</span>
          </div>

          {onlineCount === 0 ? (
            <p>No users are currently connected.</p>
          ) : (
            <div className="activity-list">
              {people
                .filter((person) => person.online === true)
                .map((person) => (
                  <div
                    className="activity-person"
                    key={person.id}
                  >
                    <div
                      className="mini-person"
                      style={{
                        background: person.color || "#d9c7ff",
                      }}
                    >
                      {(person.name || "User")
                        .split(" ")
                        .map((part) => part[0])
                        .join("")
                        .slice(0, 2)
                        .toUpperCase()}
                    </div>

                    <div className="activity-copy">
                      <strong>{person.name || "User"}</strong>

                      <small>
                        {person.isYou
                          ? "You · In the office"
                          : person.role || "Team member"}
                      </small>
                    </div>

                    <span className="online-pill">
                      <i />
                      Online
                    </span>
                  </div>
                ))}
            </div>
          )}
        </section>
      </div>

      {/* Shared workspace group chat */}
      <div className="office-group-chat-section">
        <GroupChat compact />
      </div>
    </div>
  );
}