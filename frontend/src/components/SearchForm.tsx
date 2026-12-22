import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";

function SearchForm({ large = false, start = "", autoFocus = false }: { large?: boolean; start?: string; autoFocus?: boolean }) {
  const navigate = useNavigate();
  const [text, setText] = useState(start);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (text.trim()) navigate(`/search?q=${encodeURIComponent(text.trim())}`);
  }

  return (
    <form role="search" className={large ? "search search-large" : "search"} onSubmit={submit}>
      <input
        type="search"
        aria-label="Search albums and artists"
        placeholder={large ? "An album you love" : "Search albums"}
        value={text}
        maxLength={80}
        autoFocus={autoFocus}
        onChange={(event) => setText(event.target.value)}
      />
      <button type="submit">Search</button>
    </form>
  );
}

export default SearchForm;
