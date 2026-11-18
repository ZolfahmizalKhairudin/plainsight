// Plainsight shared dialogs v1
let sequence = 0
let queue = []
const listeners = new Set()
function notify() {
  listeners.forEach(listener => listener())
}
export const subscribeDialogs = listener => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
export const currentDialog = () => queue[0] || null
export function settleDialog(id, value) {
  if (queue[0]?.id !== id) return
  const request = queue[0]
  queue = queue.slice(1)
  request.resolve(value)
  notify()
}
function show(type, message, defaultValue = '', options = {}) {
  const text = String(message ?? '')
  const destructive = /delete|remove|discard|permanent/i.test(text)
  return new Promise(resolve => {
    queue = [
      ...queue,
      {
        id: ++sequence,
        type,
        message: text,
        defaultValue: String(defaultValue ?? ''),
        title:
          options.title ||
          (type === 'alert'
            ? 'Notice'
            : type === 'prompt'
              ? 'Confirm your action'
              : /sign out/i.test(text)
                ? 'Sign out?'
                : destructive
                  ? 'Confirm changes'
                  : 'Please confirm'),
        confirmLabel:
          options.confirmLabel || (type === 'alert' ? 'OK' : /sign out/i.test(text) ? 'Sign out' : 'Confirm'),
        destructive: options.destructive ?? destructive,
        resolve,
      },
    ]
    notify()
  })
}
export const confirmDialog = (message, options = {}) => show('confirm', message, '', options)
export const alertDialog = message => show('alert', message)
export const promptDialog = (message, defaultValue = '') => show('prompt', message, defaultValue)
