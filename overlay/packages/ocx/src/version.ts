declare const OCX_VERSION: string | undefined
declare const OCX_BUILD_COMMIT: string | undefined
declare const OCX_UPSTREAM_VERSION: string | undefined
declare const OCX_UPDATE_ENDPOINT: string | undefined
declare const OCX_BUILD: boolean | undefined

const version = typeof OCX_VERSION === "string" ? OCX_VERSION : "1.0.0-dev"
const build = typeof OCX_BUILD_COMMIT === "string" ? OCX_BUILD_COMMIT : "local"
const upstream = typeof OCX_UPSTREAM_VERSION === "string" ? OCX_UPSTREAM_VERSION : "2.4.3"
// OCX updates come only from the OCX release channel. A build may override the
// endpoint, and users may point `update.endpoint` at a self-hosted mirror.
const updateEndpoint =
  typeof OCX_UPDATE_ENDPOINT === "string" && OCX_UPDATE_ENDPOINT.trim()
    ? OCX_UPDATE_ENDPOINT.trim()
    : "https://github.com/mohamedatr1/ocx/releases/latest/download/update-manifest.json"
const ocxBuild = typeof OCX_BUILD === "boolean" ? OCX_BUILD : false

export {
  version as OCX_VERSION,
  build as OCX_BUILD_COMMIT,
  upstream as OCX_UPSTREAM_VERSION,
  updateEndpoint as OCX_UPDATE_ENDPOINT,
  ocxBuild as OCX_BUILD_ENABLED,
}
