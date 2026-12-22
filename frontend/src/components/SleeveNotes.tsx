import { useState } from "react";
import type { Story } from "../types";

/** What Wikipedia says, set like the notes inside a record sleeve. */
function SleeveNotes({ title, story }: { title: string; story: Story }) {
  const [isOpen, setIsOpen] = useState(false);
  const [lead, ...rest] = story.text;

  return (
    <section className="notes">
      <h2>{title}</h2>
      {lead && (
        <div className="notes-words">
          <p className="notes-lead">{lead}</p>
          {rest.length > 0 && (
            <div className={isOpen ? "notes-rest is-open" : "notes-rest"}>
              {rest.map((paragraph, i) => <p key={i}>{paragraph}</p>)}
            </div>
          )}
          {rest.length > 0 && !isOpen && <button type="button" className="link notes-more" onClick={() => setIsOpen(true)}>Read the rest</button>}
          {story.source && (
            <p className="hint">
              From <a href={story.source.url} target="_blank" rel="noreferrer">{story.source.title}</a> on Wikipedia, shared under{" "}
              <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">CC BY-SA 4.0</a>.
            </p>
          )}
        </div>
      )}
      {story.facts.length > 0 && (
        <dl className="notes-facts">
          {story.facts.map((fact) => (
            <div key={fact.label}><dt>{fact.label}</dt><dd>{fact.value}</dd></div>
          ))}
        </dl>
      )}
    </section>
  );
}

export default SleeveNotes;
