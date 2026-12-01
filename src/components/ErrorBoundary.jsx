import { Component } from 'react';
// Evita la pantalla en blanco: si algo falla, muestra el mensaje en la página.
export default class ErrorBoundary extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) { return { error }; }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div role="alert" className="min-h-svh bg-slate-950 p-8 text-slate-200">
        <h1 className="mb-2 text-xl font-bold text-emerald-300">Algo salió mal al cargar el sitio</h1>
        <pre className="whitespace-pre-wrap text-sm text-slate-400">{String(this.state.error?.message ?? this.state.error)}</pre>
      </div>
    );
  }
}
