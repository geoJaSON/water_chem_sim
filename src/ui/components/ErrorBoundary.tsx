import { Component, type ErrorInfo, type ReactNode } from 'react';
import { describeError } from '../lib/errors';

interface Props {
  /** Name of the area shown in the message, e.g. the tab label. */
  label: string;
  children: ReactNode;
}

interface State {
  error: unknown;
  hasError: boolean;
  attempt: number;
}

/** Contains a rendering error to one tab (or one chart) so the rest of the app keeps working. */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null, hasError: false, attempt: 0 };

  static getDerivedStateFromError(error: unknown): Partial<State> {
    return { error, hasError: true };
  }

  componentDidCatch(error: unknown, info: ErrorInfo): void {
    console.error(`[${this.props.label}]`, error, info.componentStack);
  }

  private reset = () => {
    this.setState((s) => ({ error: null, hasError: false, attempt: s.attempt + 1 }));
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="boundary" role="alert">
          <p className="boundary__title">{this.props.label} stopped because of an error.</p>
          <p className="boundary__message">{describeError(this.state.error)}</p>
          <p className="boundary__help">Other tabs still work. Reload this view to try again with the same inputs.</p>
          <button type="button" className="btn" onClick={this.reset}>
            Reload view
          </button>
        </div>
      );
    }
    // The key forces a fresh mount after "Reload view".
    return <div key={this.state.attempt} className="boundary-content">{this.props.children}</div>;
  }
}
