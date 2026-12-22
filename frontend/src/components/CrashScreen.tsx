import { Component, type ReactNode } from "react";
import { Notice } from "./Notice";

/** If a page breaks, show a way out instead of a blank screen. */
class CrashScreen extends Component<{ children: ReactNode }, { crashed: boolean }> {
  state = { crashed: false };

  static getDerivedStateFromError() {
    return { crashed: true };
  }

  render() {
    if (!this.state.crashed) return this.props.children;
    return (
      <Notice title="This page stopped working">
        <button type="button" className="button" onClick={() => location.reload()}>Reload the page</button>
      </Notice>
    );
  }
}

export default CrashScreen;
