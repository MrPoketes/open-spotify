import { createRootRoute, HeadContent, Scripts } from "@tanstack/react-router"
import type { ReactNode } from "react"
import appStylesUrl from "../styles/app.css?url"

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Open Spotify" },
    ],
    links: [{ rel: "stylesheet", href: appStylesUrl }],
  }),
  // In SPA mode only the shell is prerendered; routes render on the client
  // inside it. Putting the page content here instead would cause a
  // hydration mismatch with the prerendered `_shell.html`.
  shellComponent: RootDocument,
})

function RootDocument({ children }: { readonly children: ReactNode }) {
  return (
    // src/renderer/client.tsx applies the saved theme's inline style to <html>
    // before React hydrates so the first frame already has the user's colors,
    // while the server-rendered SPA shell cannot read the saved theme.
    <html lang="en" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  )
}
