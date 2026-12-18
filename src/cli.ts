import { CLI_PICK_HINT, formatJump, formatPlace, formatToggle } from './core/format.ts'
import { jump, jumpTo, toggle } from './core/jump.ts'

const caller = process.env.ORCA_TERMINAL_HANDLE ?? null
const query = process.argv.slice(2).join(' ').trim()

async function main(): Promise<string> {
  if (query === '') return formatToggle(await toggle())
  if (/^\d+$/.test(query)) return formatPlace('↗ 점프:', await jumpTo(query, caller))
  return formatJump(query, await jump(query, caller), CLI_PICK_HINT)
}

main().then(
  (text) => console.log(text),
  (error: Error) => {
    console.error(error.message)
    process.exitCode = 1
  }
)
