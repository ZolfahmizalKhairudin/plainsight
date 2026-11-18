import { useEffect, useRef, useState } from 'react'
import api from './api'

const fingerprint = value => {
  const sorted = input =>
    Array.isArray(input)
      ? input.map(sorted)
      : input && typeof input === 'object'
        ? Object.fromEntries(
            Object.keys(input)
              .sort()
              .map(key => [key, sorted(input[key])])
          )
        : input
  const { at, ...content } = value
  return JSON.stringify(sorted(content))
}
const TTL = 7 * 86400000
export default function useAgreementRecovery({ owner, context, state, dirty, enabled, onRestore, allowLatest = true }) {
  const key = `plainsight.agreementRecovery.${owner}.${context}`
  const [loadedContext, setLoadedContext] = useState(null),
    [status, setStatus] = useState('loading'),
    [message, setMessage] = useState('')
  const current = useRef({}),
    revision = useRef(0),
    initialized = useRef(null),
    chain = useRef(Promise.resolve()),
    paused = useRef(false),
    conflict = useRef(false)
  const mounted = useRef(true),
    restore = useRef(onRestore),
    lastSynced = useRef('')
  current.current = { state, dirty, context, key, owner }
  restore.current = onRestore
  const serialized = JSON.stringify(state)
  const backup = () => {
    const value = current.current
    if (!value.dirty) return null
    const checkpoint = { ...value.state, at: Date.now() }
    try {
      sessionStorage.setItem(value.key, JSON.stringify({ owner: value.owner, state: checkpoint }))
    } catch {
      if (mounted.current)
        setMessage('Browser recovery storage is unavailable. Keep this page open until account recovery is saved.')
    }
    return checkpoint
  }
  function localRead() {
    try {
      const value = JSON.parse(sessionStorage.getItem(key))
      if (value?.owner === owner && Date.now() - value.state?.at < TTL) return value.state
      sessionStorage.removeItem(key)
      const legacyKey = `plainsight.agreementRecovery.${owner}`
      const legacy = JSON.parse(sessionStorage.getItem(legacyKey))
      if (
        legacy?.owner === owner &&
        Date.now() - legacy.at < TTL &&
        (legacy.draftId ? `draft-${legacy.draftId}` : 'new') === context
      ) {
        sessionStorage.removeItem(legacyKey)
        return legacy
      }
    } catch {
      /* invalid or disabled storage */
    }
    return null
  }
  function saveNow() {
    const checkpoint = backup(),
      target = current.current.context
    if (checkpoint && revision.current > 0 && fingerprint(checkpoint) === lastSynced.current) return chain.current
    if (!checkpoint || paused.current || conflict.current || initialized.current !== target) return chain.current
    if (mounted.current) setStatus('saving')
    const operation = chain.current
      .catch(() => {})
      .then(async () => {
        if (
          current.current.context !== target ||
          paused.current ||
          conflict.current ||
          fingerprint(checkpoint) === lastSynced.current
        )
          return
        const { data } = await api.put(`/agreement-recovery/${target}`, {
          revision: revision.current,
          state: checkpoint,
        })
        if (current.current.context === target) {
          revision.current = data.revision
          lastSynced.current = fingerprint(checkpoint)
          if (mounted.current) {
            const latest = fingerprint(current.current.state) === fingerprint(checkpoint)
            setStatus(latest ? 'saved' : 'pending')
            setMessage(
              latest
                ? 'Recovery saved to your account. Save draft to add this version to History.'
                : 'Latest edits are backed up in this tab and waiting to sync.'
            )
          }
        }
      })
      .catch(error => {
        if (current.current.context !== target) return
        if (error.response?.status === 409) conflict.current = true
        if (mounted.current) {
          setStatus(error.response?.status === 409 ? 'conflict' : 'local')
          setMessage(
            error.response?.status === 409
              ? 'A newer account recovery exists from another tab. This tab’s work is preserved locally.'
              : 'Account recovery could not sync. This tab’s work is preserved locally; retry when connected.'
          )
        }
      })
    chain.current = operation
    return operation
  }
  useEffect(() => {
    mounted.current = true
    return () => {
      backup()
      mounted.current = false
    }
  }, [])
  useEffect(() => {
    if (!enabled || initialized.current === context) return
    const controller = new AbortController(),
      local = context === 'new' && !allowLatest ? null : localRead()
    let active = true
    setStatus('loading')
    paused.current = false
    conflict.current = false
    revision.current = 0
    async function load() {
      let remote = null,
        connected = true
      try {
        const { data } = await api.get(`/agreement-recovery/${context}`, { signal: controller.signal })
        if (!active) return
        revision.current = data.revision
        remote = data.state
        if (context === 'new' && !allowLatest) {
          if (data.state) await api.delete('/agreement-recovery/new', { params: { revision: data.revision } })
          sessionStorage.removeItem(key)
          remote = null
          revision.current = 0
        }
        if (!local && !remote && context === 'new' && allowLatest) {
          const latest = await api.get('/agreement-recoveries/latest', { signal: controller.signal })
          if (!active) return
          if (latest.data.state) {
            remote = latest.data.state
            revision.current = latest.data.revision
          }
        }
      } catch (error) {
        if (!active) return
        connected = false
        setMessage('Account recovery is unavailable. Local recovery remains available in this browser tab.')
        setStatus('local')
      }
      if (!active) return
      lastSynced.current = remote ? fingerprint(remote) : ''
      const newest = local && (!remote || local.at >= remote.at) ? local : remote
      const resolved = newest?.draftId ? `draft-${newest.draftId}` : context
      initialized.current = resolved
      setLoadedContext(resolved)
      if (newest && !current.current.dirty) {
        restore.current(newest)
        setMessage('Your unfinished work was restored automatically. Save draft to add a version to History.')
      } else if (newest && current.current.dirty) {
        conflict.current = true
        setStatus('conflict')
        setMessage('Recovery was found while this page was being edited. Your current work is preserved locally.')
      }
      if (!conflict.current) setStatus(!connected ? 'local' : newest ? 'restored' : 'ready')
    }
    load()
    return () => {
      active = false
      controller.abort()
    }
  }, [owner, context, enabled, allowLatest])
  useEffect(() => {
    if (!dirty) {
      paused.current = false
      return
    }
    backup()
    if (loadedContext !== context || paused.current || conflict.current) return
    if (fingerprint(state) === lastSynced.current) return
    setStatus('pending')
    setMessage('Latest edits are backed up in this tab and waiting to sync.')
    const timer = setTimeout(saveNow, 1000)
    return () => clearTimeout(timer)
  }, [serialized, dirty, loadedContext, context])
  useEffect(() => {
    const preserve = () => {
      backup()
      saveNow()
    }
    window.addEventListener('session:ending', preserve)
    window.addEventListener('pagehide', preserve)
    return () => {
      window.removeEventListener('session:ending', preserve)
      window.removeEventListener('pagehide', preserve)
    }
  }, [])
  async function clear() {
    paused.current = true
    const target = current.current.context
    await chain.current
    try {
      await api.delete(`/agreement-recovery/${target}`, { params: { revision: revision.current } })
      sessionStorage.removeItem(current.current.key)
      revision.current = 0
      lastSynced.current = ''
      paused.current = false
      setStatus('ready')
      setMessage('')
      return true
    } catch {
      paused.current = false
      setStatus('conflict')
      setMessage('Recovery could not be cleared. Reload to review the latest checkpoint before discarding it.')
      return false
    }
  }
  async function retry({ replace = false } = {}) {
    try {
      const { data } = await api.get(`/agreement-recovery/${current.current.context}`)
      if (data.state && !replace && data.revision !== revision.current) {
        conflict.current = true
        setStatus('conflict')
        setMessage('A newer recovery exists. Choose which copy to keep.')
        return
      }
      revision.current = data.revision
      conflict.current = false
      paused.current = false
      lastSynced.current = data.state ? fingerprint(data.state) : ''
      initialized.current = current.current.context
      await saveNow()
    } catch {
      setStatus('local')
      setMessage('Still offline. This tab’s local recovery is preserved.')
    }
  }
  async function loadRemote() {
    try {
      const { data } = await api.get(`/agreement-recovery/${current.current.context}`)
      if (!data.state) {
        setMessage('No account recovery is available for this draft.')
        return
      }
      backup()
      revision.current = data.revision
      lastSynced.current = fingerprint(data.state)
      conflict.current = false
      restore.current(data.state)
      setStatus('restored')
      setMessage('Account recovery restored. Review it before saving.')
    } catch {
      setMessage('Could not load account recovery. Your local work is preserved.')
    }
  }
  function protect(patch) {
    current.current = { ...current.current, state: { ...current.current.state, ...patch }, dirty: true }
    backup()
  }
  return { ready: loadedContext === context, status, message, clear, retry, loadRemote, protect }
}
