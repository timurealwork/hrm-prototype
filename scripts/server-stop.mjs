import { identity, lock, pidFile, readState, removeState, stopVerified } from './server-common.mjs'

async function main() {
  const unlock = lock()
  try {
    const state = readState()
    if (!state) {
      console.log('Server is not running.')
      return
    }
    const current = identity(state.pid)
    if (!current) {
      removeState()
      console.log('Server was not running. Removed stale PID file.')
      return
    }
    if (current !== state.identity) {
      removeState()
      console.log(`PID ${state.pid} belongs to another process; it was left running. Removed stale state from ${pidFile}.`)
      return
    }
    await stopVerified(state)
    removeState()
    console.log(`Server stopped (PID ${state.pid}).`)
  } finally {
    unlock()
  }
}

main().catch((error) => { console.error(error.message); process.exitCode = 1 })
