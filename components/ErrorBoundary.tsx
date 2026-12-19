"use client";

import { Component, type ErrorInfo, type ReactNode } from "react";
import { AlertTriangle } from "lucide-react";

interface ErrorBoundaryProps {
  label: string;
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Error handled gracefully within isolated panel boundary
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex flex-col items-center justify-center rounded-xl border border-drawdown/30 bg-panel p-6 text-center text-xs text-slate-300">
          <AlertTriangle
            className="mb-2 h-5 w-5 text-drawdown"
            aria-hidden="true"
          />
          <p className="font-semibold text-white">
            {this.props.label} encountered a rendering issue
          </p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false })}
            className="mt-3 rounded-md border border-borderSubtle bg-panelAlt px-3 py-1 text-[11px] text-slate-200 transition hover:border-ai/60"
          >
            Retry
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
