import { test as base } from '@playwright/test'

type CleanupType = (task: () => PromiseLike<unknown>) => void

// Playwright awaits fixture teardown even after a test times out; a finally inside the test may never run.
export const test = base.extend<{ cleanup: CleanupType }>({
  // eslint-disable-next-line no-empty-pattern -- Playwright reads a fixture's dependencies from this pattern
  cleanup: async ({}, run) => {
    const tasks: (() => PromiseLike<unknown>)[] = []
    await run(task => { tasks.push(task) })
    const failures: unknown[] = []
    for (const task of tasks.reverse()) await Promise.resolve(task()).catch((error: unknown) => failures.push(error))
    if (failures.length > 0) throw failures[0]
  }
})

export { expect } from '@playwright/test'
