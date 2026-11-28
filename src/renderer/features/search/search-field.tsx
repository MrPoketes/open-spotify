import { useRouter, type ParsedLocation } from "@tanstack/react-router"
import { Option, Schema } from "effect"
import { Search, X } from "lucide-react"
import { use, useEffect, useRef, useState, type KeyboardEvent } from "react"
import { attemptNavigation } from "../../lib/attempt-navigation"
import { RendererRuntimeContext } from "../../lib/renderer-runtime"
import { IconButton } from "../../ui/icon-button"
import { Input } from "../../ui/input"
import { IsMacContext } from "../shortcuts/is-mac-context"
import { ariaKeyShortcut } from "../shortcuts/key-combo"
import { shortcutKeys, windowShortcuts } from "../shortcuts/keyboard-shortcuts"
import { useKeyboardShortcut } from "../shortcuts/use-keyboard-shortcut"
import { SearchParams } from "./search-params"

// Long enough that a word typed at a normal pace sends one search, short
// enough that results seem to follow the typing.
const typingPauseMs = 300

const decodeSearchParams = Schema.decodeUnknownOption(SearchParams)

// The query a page shows if it is the search page, or null for any other page.
const queryShownAt = ({ pathname, search }: ParsedLocation) => {
  if (pathname !== "/search") {
    return null
  }
  return decodeSearchParams(search).pipe(
    Option.map(({ q }) => q ?? ""),
    Option.getOrElse(() => ""),
  )
}

function ClearSearchButton({ onClear }: { readonly onClear: () => void }) {
  return (
    <span className="absolute top-1/2 right-0.5 -translate-y-1/2">
      <IconButton label="Clear search" icon={X} onClick={onClear} />
    </span>
  )
}

export function SearchField() {
  const runtime = use(RendererRuntimeContext)
  const isMac = use(IsMacContext)
  const router = useRouter()
  const [text, setText] = useState(() => queryShownAt(router.state.location) ?? "")
  const input = useRef<HTMLInputElement>(null)
  const sentQuery = useRef(queryShownAt(router.state.location))
  const pendingSearch = useRef<ReturnType<typeof setTimeout>>(undefined)
  useKeyboardShortcut("focusSearch", () => input.current?.focus())

  // The search the field sent may arrive while the user types on, so it
  // changes nothing. Any other page means the user went elsewhere: a search
  // still waiting to be sent no longer applies, and the field shows that
  // page's query, or nothing away from search.
  useEffect(
    () =>
      router.subscribe("onBeforeNavigate", ({ toLocation, hrefChanged }) => {
        const shownQuery = queryShownAt(toLocation)
        if (!hrefChanged || (shownQuery !== null && shownQuery === sentQuery.current)) {
          return
        }
        clearTimeout(pendingSearch.current)
        sentQuery.current = shownQuery
        setText(shownQuery ?? "")
      }),
    [router],
  )

  useEffect(() => () => clearTimeout(pendingSearch.current), [])

  // Typing on another page opens a new search page, which Back leaves; on the
  // search page each query replaces the last, so Back does not step through
  // every pause in the typing.
  const search = (query: string) => {
    const isOnSearchPage = router.state.location.pathname === "/search"
    if (query === "" && !isOnSearchPage) {
      return
    }
    sentQuery.current = query
    runtime.runFork(
      attemptNavigation(() =>
        router.navigate({
          to: "/search",
          search: query === "" ? {} : { q: query },
          replace: isOnSearchPage,
        }),
      ),
    )
  }

  const changeText = (nextText: string) => {
    setText(nextText)
    clearTimeout(pendingSearch.current)
    pendingSearch.current = setTimeout(() => search(nextText.trim()), typingPauseMs)
  }

  // The clear button disappears once pressed, so focus goes back to the
  // field instead of being lost.
  const clear = () => {
    setText("")
    clearTimeout(pendingSearch.current)
    search("")
    input.current?.focus()
  }

  const clearOnEscape = (event: KeyboardEvent) => {
    if (event.key === "Escape") {
      event.preventDefault()
      clear()
    }
  }

  return (
    // The field keeps its hover color while the pointer is on the clear
    // button, which sits over it.
    <div className="group relative w-full max-w-md">
      <Search
        aria-hidden
        size={16}
        className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted"
      />
      <Input
        ref={input}
        type="search"
        aria-label="Search"
        aria-keyshortcuts={ariaKeyShortcut(shortcutKeys(windowShortcuts.focusSearch, isMac), isMac)}
        placeholder="Search"
        value={text}
        onChange={(event) => changeText(event.target.value)}
        onKeyDown={clearOnEscape}
        className="rounded-full pr-10 pl-9 group-hover:bg-surface-overlay"
      />
      {text === "" ? null : <ClearSearchButton onClear={clear} />}
    </div>
  )
}
