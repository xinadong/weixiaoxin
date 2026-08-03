const env = import.meta.env.VITE_CLOUDBASE_ENV_ID
const region = import.meta.env.VITE_CLOUDBASE_REGION ?? 'ap-shanghai'
const accessKey = import.meta.env.VITE_CLOUDBASE_ACCESS_KEY

export const cloudbaseConfigured = Boolean(env && env !== 'your-dev-env-id' && accessKey && accessKey !== 'your-publishable-key')

let appPromise: ReturnType<typeof createApp> | undefined

async function createApp() {
  const { default: cloudbase } = await import('@cloudbase/js-sdk')
  return cloudbase.init({ env: env!, region, accessKey: accessKey! })
}

export function getCloudbaseApp() {
  if (!cloudbaseConfigured) return Promise.resolve(undefined)
  appPromise ??= createApp()
  return appPromise
}
