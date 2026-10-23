
import { Search, UserPlus, SlidersHorizontal } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { getUsers } from "../services/users";

export default function PeoplePage({ people = [] }) {
  const [query, setQuery] = useState("");
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadUsers() {
      try {
        const data = await getUsers();
        const list = Array.isArray(data) ? data : data.users ?? [];

        if (!cancelled) {
          setUsers(
            list.map((user) => ({
              ...user,
              id: user._id || user.id,
              online: user.status === "active",
              role: user.role || "Team member",
              color: "#d9c7ff",
            }))
          );
        }
      } catch (err) {
        if (!cancelled) setError(err.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadUsers();

    return () => {
      cancelled = true;
    };
  }, []);

  // Use backend users when available; otherwise retain the existing demo people.
  const displayedPeople = users.length > 0 ? users : people;

  const filtered = useMemo(
    () =>
      displayedPeople.filter((person) =>
        (person.name || "")
          .toLowerCase()
          .includes(query.toLowerCase())
      ),
    [displayedPeople, query]
  );

  return (
    <div className="page-content secondary-page">
      <section className="page-intro">
        <div className="eyebrow">
          <span className="eyebrow-line" /> YOUR TEAM
        </div>
        <h1>People <span>directory.</span></h1>
        <p>Find your teammates and see who's around to connect.</p>
      </section>

      <div className="directory-toolbar">
        <label className="directory-search">
          <Search size={17} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search people..."
          />
        </label>

        <button className="secondary-button">
          <SlidersHorizontal size={16} /> Filters
        </button>

        <button className="primary-button">
          <UserPlus size={16} /> Invite people
        </button>
      </div>

      {loading && <p>Loading teammates...</p>}
      {error && <p role="alert">{error}</p>}

      <div className="people-grid">
        {filtered.map((person) => (
          <article className="person-card" key={person.id}>
            <div className="person-card-top">
              <div
                className="large-person"
                style={{ background: person.color || "#d9c7ff" }}
              >
                {(person.name || "?")
                  .split(" ")
                  .map((part) => part[0])
                  .join("")}
              </div>

              <span
                className={`online-pill ${
                  person.online === false ? "offline" : ""
                }`}
              >
                <i />
                {person.online === false ? "Away" : "Online"}
              </span>
            </div>

            <h3>{person.name}</h3>
            <p>{person.role || "Team member"}</p>

            <div className="person-card-bottom">
              <span>Design Studio</span>
              <button aria-label={`View ${person.name}`}>
                View profile ↗
              </button>
            </div>
          </article>
        ))}
      </div>

      {!loading && !error && filtered.length === 0 && (
        <div className="empty-state">
          No teammates match “{query}”. Try another name.
        </div>
      )}
    </div>
  );
}
