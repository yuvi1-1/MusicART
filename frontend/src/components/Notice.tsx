import type { ReactNode } from "react";

/** A message that takes the place of content: nothing here yet, or it failed. */
export function Notice({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="notice">
      <h2>{title}</h2>
      {children}
    </div>
  );
}

export function LoadFailed({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <Notice title={message}>
      <button type="button" className="button" onClick={onRetry}>Try again</button>
    </Notice>
  );
}

/** Something extra on a page did not load. The rest of the page still works. */
export function PartFailed({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <p role="alert">
      {message} <button type="button" className="link" onClick={onRetry}>Try again</button>
    </p>
  );
}

export function Loading({ what }: { what: string }) {
  return <p className="loading" role="status">Loading {what}</p>;
}
