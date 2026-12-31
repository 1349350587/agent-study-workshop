import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'cn.agentstudy.workshop',
  appName: 'Agent 学习工坊',
  webDir: 'dist',
  loggingBehavior: 'none',
  plugins: { CapacitorSQLite: { androidIsEncryption: false } },
}
export default config
