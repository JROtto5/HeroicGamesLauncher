import { launchGame } from '../games'
import { callRunner, prepareLaunch, setupWrappers } from '../../../launcher'
import type { Game } from 'common/types/game_manager'
import type LogWriter from 'backend/logger/log_writer'

jest.mock('backend/logger')
jest.mock('backend/utils', () => ({ sendGameStatusUpdate: jest.fn() }))
jest.mock('fs/promises', () => ({
  access: jest.fn(),
  chmod: jest.fn()
}))
jest.mock('../../../dialog/dialog', () => ({
  showDialogBoxModalAuto: jest.fn()
}))
jest.mock('../../../game_config', () => ({
  GameConfig: {
    get: () => ({ config: {}, getSettings: () => Promise.resolve({}) })
  }
}))
jest.mock('../../../launcher', () => ({
  callRunner: jest.fn(),
  getKnownFixesEnvVariables: jest.fn(),
  launchCleanup: jest.fn(),
  prepareLaunch: jest.fn(),
  prepareWineLaunch: jest.fn(),
  runWineCommand: jest.fn(),
  setupEnvVars: jest.fn(),
  setupWrapperEnvVars: jest.fn(),
  setupWrappers: jest.fn()
}))

const unixIt = process.platform === 'win32' ? it.skip : it

const nativeGame = {
  getGameInfo: () => ({
    app_name: 'native-game',
    runner: 'sideload',
    install: { executable: '/games/native/start.sh', platform: 'linux' }
  }),
  isNative: () => true
} as unknown as Game

const logWriter = { logError: jest.fn() } as unknown as LogWriter

async function launchWithWrappers(wrappers: string[]) {
  jest.mocked(setupWrappers).mockReturnValue(wrappers)
  jest.mocked(prepareLaunch).mockResolvedValue({ success: true })
  jest.mocked(callRunner).mockResolvedValue({ stdout: '', stderr: '' })

  await launchGame(nativeGame, logWriter)

  expect(callRunner).toHaveBeenCalledTimes(1)
  const [commandParts, runner] = jest.mocked(callRunner).mock.calls[0]
  return { commandParts, bin: runner.bin, dir: runner.dir }
}

describe('launchGame (native sideloaded game)', () => {
  unixIt('runs the game from its own folder without a wrapper', async () => {
    expect(await launchWithWrappers([])).toEqual({
      commandParts: [],
      bin: 'start.sh',
      dir: '/games/native'
    })
  })

  unixIt('runs a wrapper given by its full path from that path', async () => {
    expect(await launchWithWrappers(['/opt/tools/wrap-run'])).toEqual({
      commandParts: ['/games/native/start.sh'],
      bin: 'wrap-run',
      dir: '/opt/tools'
    })
  })

  unixIt('looks up a wrapper given by name in PATH', async () => {
    expect(await launchWithWrappers(['wrap-run', '--flag'])).toEqual({
      commandParts: ['--flag', '/games/native/start.sh'],
      bin: 'wrap-run',
      dir: undefined
    })
  })
})
