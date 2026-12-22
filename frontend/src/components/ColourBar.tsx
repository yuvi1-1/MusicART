/** The five colours taken from the cover, like the test strip on a printed sheet. */
function ColourBar({ palette }: { palette: string[] }) {
  return (
    <span className="colour-bar" role="img" aria-label="Colours taken from the cover">
      {palette.map((colour, i) => (
        <span key={i} style={{ background: colour }} />
      ))}
    </span>
  );
}

export default ColourBar;
