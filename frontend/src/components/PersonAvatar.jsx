const palette = ["#d9c7ff", "#f3c9aa", "#c4e4d6", "#c7d9ff", "#f5d4e5"];

export default function PersonAvatar({ person, isYou = false, onClick }) {
  const initials = person.name.split(" ").map((part) => part[0]).slice(0, 2).join("");
  return (
    <button
      type="button"
      className={`person-marker ${isYou ? "current-person" : ""}`}
      style={{ left: `${person.x}%`, top: `${person.y}%` }}
      onClick={onClick}
      title={`${person.name}${isYou ? " (you)" : ""}`}
      aria-label={`${person.name}${isYou ? ", you" : ""}`}
    >
      {isYou && <span className="you-pulse" />}
      <span className="person-avatar" style={{ background: isYou ? "#7660dc" : (person.color || palette[person.id % palette.length]) }}>
        {initials}
        <span className={`presence-dot ${person.online === false ? "offline" : ""}`} />
      </span>
      <span className="person-label">{isYou ? "You" : person.name.split(" ")[0]}</span>
    </button>
  );
}
