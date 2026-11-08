import { closeSync, existsSync, openSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const projectDir = dirname(dirname(fileURLToPath(import.meta.url)))
export const host = process.env.DEV_SERVER_HOST || '127.0.0.1'
export const firstPort = Number(process.env.DEV_SERVER_PORT || 4173)
export const fixedPort = Boolean(process.env.DEV_SERVER_PORT)
export const lastPort = fixedPort ? firstPort : Math.min(firstPort + 99, 65535)
if (!Number.isInteger(firstPort) || firstPort < 1 || firstPort > 65535) throw new Error('Invalid DEV_SERVER_PORT.')
export function serverUrl(port) {
  const address = host === '127.0.0.1' || host === 'localhost' ? 'localhost' : host
  return `http://${address.includes(':') ? `[${address}]` : address}:${port}/`
}
export const pidFile = join(projectDir, '.dev-server.pid')
export const logFile = join(projectDir, 'dev-server.log')
const lockFile = join(projectDir, '.dev-server.lock')

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

export function lock() {
  let fd
  try {
    fd = openSync(lockFile, 'wx')
  } catch (error) {
    if (error.code === 'EEXIST') throw new Error(`Another server operation holds ${lockFile}.`)
    throw error
  }
  try {
    writeFileSync(fd, String(process.pid))
  } finally {
    closeSync(fd)
  }
  return () => unlinkSync(lockFile)
}

export function isRunning(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false
  try {
    process.kill(pid, 0)
    return true
  } catch (error) {
    if (error.code === 'ESRCH') return false
    throw error
  }
}

export function identity(pid) {
  if (!isRunning(pid)) return null
  try {
    if (process.platform === 'win32') {
      const command = `$p = Get-CimInstance Win32_Process -Filter 'ProcessId = ${pid}'; if ($null -eq $p) { exit 3 }; [pscustomobject]@{ CommandLine = $p.CommandLine; Created = $p.CreationDate.ToUniversalTime().ToString('O') } | ConvertTo-Json -Compress`
      const output = execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', command], {
        encoding: 'utf8', windowsHide: true, timeout: 10000,
      }).trim()
      const value = JSON.parse(output)
      if (!value.CommandLine || !value.Created) throw new Error('Missing process identity.')
      return JSON.stringify(value)
    }
    const value = execFileSync('ps', ['-p', String(pid), '-o', 'lstart=', '-o', 'command='], {
      encoding: 'utf8', timeout: 10000,
    }).trim()
    if (!value) throw new Error('Missing process identity.')
    return value
  } catch (error) {
    if (!isRunning(pid)) return null
    throw new Error(`Cannot verify PID ${pid}: ${error.message}`)
  }
}

export function readState() {
  if (!existsSync(pidFile)) return null
  const state = JSON.parse(readFileSync(pidFile, 'utf8'))
  if (!state || state.version !== 1 || state.projectDir !== projectDir ||
      !Number.isInteger(state.pid) || state.pid <= 0 || typeof state.identity !== 'string' ||
      typeof state.url !== 'string') {
    throw new Error(`Invalid or legacy state in ${pidFile}; verify it before migration.`)
  }
  return state
}

export function removeState() {
  if (existsSync(pidFile)) unlinkSync(pidFile)
}

export async function ready(address) {
  try {
    const response = await fetch(address, { signal: AbortSignal.timeout(1000), redirect: 'manual' })
    await response.body?.cancel()
    return response.status >= 200 && response.status < 400
  } catch {
    return false
  }
}

export async function stopVerified(state) {
  const current = identity(state.pid)
  if (!current) return
  if (current !== state.identity) throw new Error(`PID ${state.pid} belongs to another process; it was not stopped.`)
  if (process.platform === 'win32') {
    execFileSync('taskkill.exe', ['/PID', String(state.pid), '/T', '/F'], {
      stdio: 'pipe', windowsHide: true, timeout: 10000,
    })
  } else {
    process.kill(-state.pid, 'SIGTERM')
  }
  for (let attempt = 0; attempt < 50; attempt++) {
    if (!isRunning(state.pid)) return
    await sleep(100)
  }
  throw new Error(`PID ${state.pid} has not stopped; state retained in ${pidFile}.`)
}
