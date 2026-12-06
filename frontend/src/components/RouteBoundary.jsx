import { Component } from 'react'
import { Offline } from '../pages/StatusPage'

// Browsers word a failed page download differently; Vite's preload helper adds its own.
const LOAD_FAILURE = /dynamically imported module|importing a module script failed|unable to preload css|loading chunk/i

export function isLoadFailure(error) {
  return Boolean(error) && (error.name === 'ChunkLoadError' || LOAD_FAILURE.test(String(error.message)))
}

/** Shows the offline page when a page's code can't be downloaded; other errors pass through unchanged. */
export default class RouteBoundary extends Component {
  state = { error: null }

  static getDerivedStateFromError(error) {
    return { error }
  }

  render() {
    const { error } = this.state
    if (!error) return this.props.children
    if (isLoadFailure(error)) return <Offline />
    throw error
  }
}
