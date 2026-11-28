import { Link, useRouter } from "@tanstack/react-router"
import { ChevronLeft, ChevronRight, Compass, House, Settings } from "lucide-react"
import { buttonVariants } from "../../ui/button-variants"
import { IconButton } from "../../ui/icon-button"
import { Tooltip } from "../../ui/tooltip"
import { SearchField } from "../search/search-field"

const iconLinkClassName = buttonVariants({ variant: "ghost", size: "icon" })

export function TopBar() {
  const router = useRouter()

  return (
    <header className="absolute inset-x-0 top-0 z-10 flex h-(--top-bar-height) items-center gap-1 px-4 solid-once-scrolled">
      <Tooltip label="Home">
        <Link to="/" aria-label="Home" className={iconLinkClassName}>
          <House aria-hidden size={20} />
        </Link>
      </Tooltip>
      <IconButton label="Go back" icon={ChevronLeft} onClick={() => router.history.back()} />
      <IconButton label="Go forward" icon={ChevronRight} onClick={() => router.history.forward()} />
      <div className="ml-3 flex min-w-0 flex-1 items-center gap-1">
        <SearchField />
        <Tooltip label="Browse">
          <Link to="/browse" aria-label="Browse" className={iconLinkClassName}>
            <Compass aria-hidden size={20} />
          </Link>
        </Tooltip>
      </div>
      <Tooltip label="Settings">
        <Link to="/settings" aria-label="Settings" className={iconLinkClassName}>
          <Settings aria-hidden size={20} />
        </Link>
      </Tooltip>
    </header>
  )
}
