import type { CSSProperties, ReactNode } from "react";
import { splitName, titleSize, titleWidth } from "../lib/words";

/** A title set as large as its words allow, with any "(Soundtrack)" part made small. */
function BigTitle({ title, children }: { title: string; children?: ReactNode }) {
  const [name, rest] = splitName(title);
  const [size, most] = titleSize(name);
  return (
    <div className="big-title" style={{ "--size": `${size}vw`, "--most": `${most}vw` } as CSSProperties}>
      <h1 className={titleWidth(name)}>{children ?? name}</h1>
      {rest && <p>{rest}</p>}
    </div>
  );
}

export default BigTitle;
