import { closeSync, existsSync, openSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { execFileSync, spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { createServer } from 'node:net'
import {
  firstPort, fixedPort, host, identity, isRunning, lastPort, lock, logFile, pidFile, projectDir,
  readState, ready, removeState, serverUrl, sleep, stopVerified,
} from './server-common.mjs'

async function canBind(port) {
  return new Promise((resolve, reject) => {
    const probe = createServer()
    probe.once('error', (error) => {
      if (!fixedPort && ['EADDRINUSE', 'EACCES'].includes(error.code)) resolve(false)
      else reject(new Error(`Cannot use ${serverUrl(port)}: ${error.message}`))
    })
    probe.listen(port, host, () => probe.close(() => resolve(true)))
  })
}

async function attemptStart(nextBin, port) {
  const url = serverUrl(port)
  const log = openSync(logFile, 'w')
  const output = () => readFileSync(logFile, 'utf8')
  let child
  try {
    const preload = process.platform === 'win32' ? ['--require', join(projectDir, 'scripts', 'server-windows.cjs')] : []
    child = spawn(process.execPath, [...preload, nextBin, 'dev', '--webpack', '--hostname', host, '--port', String(port)], {
      cwd: projectDir, env: { ...process.env, HRM_MANAGED_SERVER: '1' },
      detached: true, stdio: ['ignore', log, log], windowsHide: true,
    })
  } finally {
    closeSync(log)
  }
  let launchError
  child.on('error', (error) => { launchError = error })
  child.unref()
  let state
  try {
    await new Promise((resolve, reject) => { child.once('spawn', resolve); child.once('error', reject) })
    const fingerprint = identity(child.pid)
    if (!fingerprint) throw new Error(`Server exited immediately; see ${logFile}.`)
    state = { version: 1, projectDir, pid: child.pid, identity: fingerprint, host, port, url }
    writeFileSync(pidFile, JSON.stringify(state, null, 2))
    const deadline = Date.now() + 120000
    while (Date.now() < deadline) {
      if (launchError) throw launchError
      if (!isRunning(child.pid)) throw new Error(`Server exited; see ${logFile}.`)
      // Next.js prints Ready after binding. Another server's HTTP response
      // must not make this launch look ready during a port race.
      if (output().includes('Ready in') && await ready(url)) {
        if (identity(child.pid) !== fingerprint) throw new Error('Process changed during startup.')
        console.log(`Server started at ${url} (PID ${child.pid}). Log: ${logFile}`)
        return true
      }
      await sleep(200)
    }
    throw new Error(`Server did not become ready in 120 seconds; see ${logFile}.`)
  } catch (error) {
    if (state) {
      await stopVerified(state)
      removeState()
    } else if (child.pid && isRunning(child.pid)) {
      // No saved identity: retain the process for inspection instead of guessing.
      throw new Error(`${error.message}. Startup child PID ${child.pid} needs inspection; see ${logFile}.`)
    }
    if (!fixedPort && output().includes('EADDRINUSE')) return false
    throw error
  }
}

async function main() {
  const unlock = lock()
  try {
    const previous = readState()
    if (previous) {
      const current = identity(previous.pid)
      if (current === previous.identity) {
        if (!await ready(previous.url)) throw new Error(`Server PID ${previous.pid} is alive but not ready; see ${logFile}.`)
        console.log(`Server is already running at ${previous.url} (PID ${previous.pid}).`)
        return
      }
      // Dead or recycled PID: remove only our state, never stop that process.
      removeState()
    }

    const require = createRequire(join(projectDir, 'package.json'))
    const nextBin = join(dirname(require.resolve('next/package.json')), 'dist', 'bin', 'next')
    const pkg = JSON.parse(readFileSync(join(projectDir, 'package.json'), 'utf8'))
    if (pkg.scripts?.predev) {
      const npmCli = process.env.npm_execpath
      if (!npmCli || !existsSync(npmCli)) throw new Error('Use npm run server:start so the predev hook can run.')
      execFileSync(process.execPath, [npmCli, 'run', 'predev'], { cwd: projectDir, stdio: 'inherit', windowsHide: true })
    }

    for (let port = firstPort; port <= lastPort; port++) {
      if (await canBind(port)) {
        // This directory is reserved for this manager. Clear it only after
        // checking the saved process, while holding the project operation lock.
        rmSync(join(projectDir, '.next', 'managed'), { recursive: true, force: true })
        if (await attemptStart(nextBin, port)) return
      }
    }
    throw new Error(`No free local port in ${firstPort}–${lastPort}. Existing servers were left running.`)
  } finally {
    unlock()
  }
}

main().catch((error) => { console.error(error.message); process.exitCode = 1 })
