import { Component, ErrorInfo, ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
  sectionName?: string;
  inline?: boolean;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Application error caught by ErrorBoundary:', error, info);
  }

  private handleReloadSection = () => {
    this.setState({ hasError: false, message: '' });
  };

  render() {
    if (this.state.hasError) {
      if (this.props.inline) {
        const label = this.props.sectionName ? `${this.props.sectionName} section` : 'this section';
        return (
          <section className="max-w-2xl mx-auto px-6 py-12">
            <div className="rounded-2xl bg-[#FFFDF9] border border-[#E4DACE] p-8 text-center shadow-xs">
              <p className="text-xs font-medium text-[#3A543D] mb-2">Gentle Recovery</p>
              <h2 className="font-display text-2xl font-semibold text-[#2D2622] mb-2">
                {this.props.sectionName ? `${this.props.sectionName} hit a small hiccup` : 'This section paused unexpectedly'}
              </h2>
              <p className="text-sm text-[#6B5E55] leading-relaxed mb-6">
                Other tabs remain safe. Reloading {label} usually clears things right up.
              </p>
              <button
                type="button"
                onClick={this.handleReloadSection}
                className="px-6 py-2.5 rounded-xl bg-[#AC5338] hover:bg-[#96442B] text-[#FFFDF9] text-sm font-medium transition-colors cursor-pointer"
              >
                Reload section
              </button>
            </div>
          </section>
        );
      }

      return (
        <div className="min-h-screen bg-[#FAF7F2] text-[#2D2622] flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-2xl bg-[#FFFDF9] border border-[#E4DACE] p-8 text-center">
            <p className="text-xs font-medium text-[#3A543D] mb-2">Gentle Recovery</p>
            <h1 className="font-display text-2xl font-semibold mb-3">
              Something paused unexpectedly
            </h1>
            <p className="text-sm text-[#6B5E55] leading-relaxed mb-6">
              We hit a small hiccup loading your space. Refreshing usually clears things right up.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-6 py-3 rounded-xl bg-[#AC5338] hover:bg-[#96442B] text-[#FFFDF9] text-sm font-medium transition-colors cursor-pointer"
            >
              Refresh page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
