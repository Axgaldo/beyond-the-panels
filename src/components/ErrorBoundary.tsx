import { Component, type ErrorInfo, type ReactNode } from 'react'

interface Props {
  children: ReactNode
}

interface State {
  hasError: boolean
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false }

  static getDerivedStateFromError(): State {
    return { hasError: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Beyond the Panels render error', error, info.componentStack)
  }

  render() {
    if (this.state.hasError) {
      const spanish = document.documentElement.lang === 'es'
      return (
        <div className="panel mx-auto mt-16 max-w-lg rounded-3xl p-8 text-center">
          <p className="eyebrow eyebrow-cyan">{spanish ? 'Señal interrumpida' : 'Signal interrupted'}</p>
          <h1 className="mt-3 font-display text-2xl">
            {spanish ? 'Algo se rompió en el multiverso.' : 'Something broke in the multiverse.'}
          </h1>
          <p className="mt-2 text-sm text-mist">
            {spanish
              ? 'Tus datos locales están a salvo. Recarga para volver a la página.'
              : 'Your local data is safe. Reload to return to the page.'}
          </p>
          <button type="button" className="btn btn-primary mt-5" onClick={() => window.location.reload()}>
            {spanish ? 'Recargar' : 'Reload'}
          </button>
        </div>
      )
    }
    return this.props.children
  }
}
