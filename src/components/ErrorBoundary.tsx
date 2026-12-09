import { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
  };

  public static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error('Application error caught by ErrorBoundary:', error, errorInfo);
  }

  public render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div
          style={{
            minHeight: '100dvh',
            display: 'grid',
            placeItems: 'center',
            padding: '24px',
            textAlign: 'center',
            fontFamily: 'var(--font-sans)',
          }}
        >
          <div className="section-card" style={{ maxWidth: '460px' }}>
            <h1 style={{ fontSize: '1.5rem', fontWeight: 700 }}>
              Ocurrió un inconveniente
            </h1>
            <p style={{ marginTop: '10px', color: 'var(--text-secondary)' }}>
              No pudimos completar la operación solicitada. Probá recargar la
              página.
            </p>
            <button
              type="button"
              className="btn btn-primary"
              style={{ marginTop: '20px' }}
              onClick={() => window.location.reload()}
            >
              Recargar página
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
