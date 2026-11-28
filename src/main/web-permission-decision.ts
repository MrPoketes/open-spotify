import type { Session } from "electron"

type PermissionCheckHandler = NonNullable<Parameters<Session["setPermissionCheckHandler"]>[0]>

type WebPermission = Parameters<PermissionCheckHandler>[1]

// Electron grants most web permissions by default. The UI needs only
// clipboard writes for its copy buttons and full screen for the now-playing
// view, so injected content cannot reach the camera, microphone, location, or
// notifications.
export function isWebPermissionGranted(permission: WebPermission): boolean {
  return permission === "clipboard-sanitized-write" || permission === "fullscreen"
}
