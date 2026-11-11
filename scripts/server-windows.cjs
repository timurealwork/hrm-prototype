// Scoped to server:start. Next forks a development worker without windowsHide;
// on Windows that worker can show the detached server's console. Node propagates
// --require to forked workers, including workers restarted after config changes.
// Keep this outside node_modules so package reinstalls do not undo the fix.
if (process.platform === 'win32' && process.env.HRM_MANAGED_SERVER === '1') {
  const childProcess = require('node:child_process')
  const originalFork = childProcess.fork
  childProcess.fork = function forkHidden(modulePath, args, options) {
    if (!Array.isArray(args)) {
      options = args
      args = []
    }
    return originalFork.call(this, modulePath, args, { ...options, windowsHide: true })
  }
}
