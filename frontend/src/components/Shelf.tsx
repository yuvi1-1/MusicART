import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { paintShelf } from "../../../shared/print-engine.mjs";
import { plural } from "../lib/words";
import type { AlbumList } from "../types";

/** A list, as records on a shelf seen from the side. A longer list takes up more of it. */
export function Shelf({ palettes }: { palettes: string[][] }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const element = canvas.current!;
    const paint = () => {
      const scale = Math.min(window.devicePixelRatio || 1, 2);
      const [width, height] = [Math.round(element.clientWidth * scale), Math.round(element.clientHeight * scale)];
      if (!width || !height) return;
      element.width = width;
      element.height = height;
      paintShelf(element.getContext("2d")!, palettes, { width, height });
    };
    const resized = new ResizeObserver(paint);
    resized.observe(element);
    return () => resized.disconnect();
  }, [palettes]);
  return <canvas ref={canvas} className="shelf" aria-hidden="true" style={{ maxWidth: `calc(${palettes.length} * var(--spine))` }} />;
}

export function ListCards({ lists, showOwner = false }: { lists: AlbumList[]; showOwner?: boolean }) {
  return (
    <ul className="lists">
      {lists.map((list) => (
        <li key={list.id}>
          <Link to={`/list/${list.id}`}>
            {list.albums.length > 0 ? <Shelf palettes={list.albums.map((album) => album.palette)} /> : <span className="shelf shelf-empty" />}
            <b>{list.title}</b>
            <span>
              {plural(list.count, "album")}
              {showOwner && ` by ${list.user.username}`}
              {!list.isPublic && ", only you can see it"}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
