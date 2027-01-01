import { Component, type ReactNode } from "react";

// If a screen breaks, say so and offer the way back, instead of a blank page.
export class Problem extends Component<{ children: ReactNode }, { broke: boolean }> {
  state = { broke: false };
  static getDerivedStateFromError = () => ({ broke: true });
  render() {
    if (!this.state.broke) return this.props.children;
    return (
      <main className="empty">
        <h1>This screen stopped working</h1>
        <p>What you saved is still on this device. Load the page again to carry on.</p>
        <button type="button" className="btn btn-primary" onClick={() => location.reload()}>Load again</button>
      </main>
    );
  }
}
