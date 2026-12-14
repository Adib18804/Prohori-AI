import React from 'react';
import ReactDOM from 'react-dom/client';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/500.css';
import '@fontsource/jetbrains-mono/600.css';
import App from './App.tsx';
import { ProhoriMark } from '@/components/brand/ProhoriBrand';

type BoundaryState = { hasError: boolean };

class ApplicationErrorBoundary extends React.Component<React.PropsWithChildren, BoundaryState> {
  state: BoundaryState = { hasError: false };

  static getDerivedStateFromError(): BoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('Prohori AI failed to render:', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="flex min-h-screen items-center justify-center bg-[#f7f7f4] px-4 text-slate-900">
          <section className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-7 text-center shadow-sm">
            <ProhoriMark size="lg" className="mx-auto mb-4" />
            <h1 className="text-xl font-bold">Prohori AI could not load this page</h1>
            <p className="mt-2 text-sm leading-6 text-slate-600">A browser or application error interrupted the page. Reload to try again.</p>
            <button type="button" onClick={() => window.location.reload()} className="mt-5 min-h-11 rounded-xl bg-teal-700 px-5 text-sm font-semibold text-white transition hover:bg-teal-800">Reload page</button>
          </section>
        </main>
      );
    }
    return this.props.children;
  }
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ApplicationErrorBoundary>
      <App />
    </ApplicationErrorBoundary>
  </React.StrictMode>,
);
