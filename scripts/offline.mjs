// Tests and story reconstruction must not use the player's model account.
// Tests that exercise the provider replace fetch with their own local mock.
import {fileURLToPath} from 'node:url'
delete process.env.DEEPSEEK_API_KEY
delete process.env.GENESIS_DESIGN_MODEL
process.env.GENESIS_ENV=fileURLToPath(import.meta.url)
globalThis.fetch=async()=>{throw Error('离线验证禁止发起网络请求。')}
