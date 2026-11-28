import { FolderCog } from "lucide-react"
import { memo, use, useRef, useState, type RefObject } from "react"
import {
  defaultSidebarWidth,
  maximumSidebarWidth,
  minimumSidebarWidth,
} from "../../../shared/sidebar-width"
import { RendererRuntimeContext } from "../../lib/renderer-runtime"
import { saveSetting } from "../../lib/saved-setting"
import { MenuButton } from "../../ui/menu-button"
import { PaneDivider } from "../../ui/pane-divider"
import { RowDragArea } from "../../ui/row-drag-area"
import { useElementWidth } from "../../ui/use-element-width"
import { FoldersFileOutcomeMessage } from "../folders/folders-file-outcome-message"
import { SidebarFolderTree } from "../folders/sidebar-folder-tree"
import { useFoldersFileActions } from "../folders/use-folders-file-actions"
import { Library } from "../library/library"
import { SidebarRailContext } from "./sidebar-rail-context"
import { SidebarToggleButton } from "./sidebar-toggle-button"
import { useSidebarCollapse, type SidebarCollapse } from "./use-sidebar-collapse"

interface SidebarProps {
  readonly savedWidth: number
  readonly savedCollapsed: boolean
}

// The steps and their timing are the pane and sidebar utilities in app.css.
// Changes the divider makes do not animate, so dragging it still follows the
// pointer directly.
const resizeClassName = ({ isAnimating }: SidebarCollapse) => (isAnimating ? "pane-resizing" : "")

const fadeClassName = ({ isCollapsed, isRailShown, isAnimating }: SidebarCollapse) => {
  if (isRailShown) return isAnimating ? "sidebar-rail-in" : ""
  if (isCollapsed) return "sidebar-labels-out"
  return isAnimating ? "sidebar-labels-in" : ""
}

// The width lives here, not in the shell, so that resizing re-renders only
// the sidebar.
export function Sidebar({ savedWidth, savedCollapsed }: SidebarProps) {
  const runtime = use(RendererRuntimeContext)
  const [width, setWidth] = useState(savedWidth)
  const sidebarRef = useRef<HTMLElement>(null)
  const toggleRef = useRef<HTMLButtonElement>(null)
  const { elementRef: railRulerRef, width: railWidth } = useElementWidth()
  const { collapse, toggleCollapsed, followDivider, finishFade, rail } = useSidebarCollapse(
    savedCollapsed,
    sidebarRef,
    toggleRef,
  )

  return (
    <>
      <nav
        ref={sidebarRef}
        aria-label="Library"
        // The sidebar narrows only once the rail has replaced its contents, so
        // that render lands before the motion starts instead of on its first frame.
        style={{ width: collapse.isRailShown ? railWidth : width }}
        className={`relative flex shrink-0 flex-col gap-3 pt-3 ${resizeClassName(collapse)}`}
        onAnimationEnd={finishFade}
      >
        {/* The rail's width follows the theme's spacing (app.css), but the
            divider works in pixels, so this empty element measures it. The
            collapsed sidebar takes the measured width, so the two agree. */}
        <div
          ref={railRulerRef}
          aria-hidden
          className="invisible absolute h-0 w-(--sidebar-rail-width)"
        />
        <SidebarRailContext value={rail}>
          <SidebarContents
            collapse={collapse}
            onToggleCollapsed={toggleCollapsed}
            toggleRef={toggleRef}
          />
        </SidebarRailContext>
      </nav>
      <PaneDivider
        label="Resize sidebar"
        paneSide="left"
        paneWidth={width}
        minimumWidth={minimumSidebarWidth}
        maximumWidth={maximumSidebarWidth}
        defaultWidth={defaultSidebarWidth}
        onResize={setWidth}
        onResizeEnd={(newWidth) => runtime.runFork(saveSetting("sidebarWidth", newWidth))}
        collapse={{
          isCollapsed: collapse.isCollapsed,
          collapsedWidth: railWidth,
          onCollapsedChange: followDivider,
        }}
      />
    </>
  )
}

interface SidebarContentsProps {
  readonly collapse: SidebarCollapse
  readonly onToggleCollapsed: () => void
  readonly toggleRef: RefObject<HTMLButtonElement | null>
}

// Dragging the divider changes the width on every pointer move, and
// re-rendering the whole library each time made dragging slow. The rail
// hides the scrollbar, which would take the width of its artwork; the wheel
// and keyboard focus still scroll it.
const SidebarContents = memo(function SidebarContents(props: SidebarContentsProps) {
  const { collapse } = props
  return (
    <>
      <SidebarHeader {...props} />
      {/* One drag area holds both, so library rows can be dropped on folders. */}
      <RowDragArea>
        <div
          className={`min-h-0 flex-1 overflow-y-auto px-2 pb-2 ${collapse.isRailShown ? "[scrollbar-width:none]" : ""} ${fadeClassName(collapse)}`}
        >
          <SidebarFolderTree />
          <Library />
        </div>
      </RowDragArea>
    </>
  )
})

// The outcome of a folders file action lives here, apart from the library, so
// that showing it does not re-render every library row. The toggle comes
// first in both widths, so it stays mounted and keeps focus when pressed. It
// does not fade with the labels: in the rail it slides over to center on the
// artwork column as the sidebar narrows.
function SidebarHeader({ collapse, onToggleCollapsed, toggleRef }: SidebarContentsProps) {
  const foldersFileActions = useFoldersFileActions()

  return (
    <div className="flex flex-col px-2">
      <div className="flex h-10 items-center gap-1">
        <div
          className={`${collapse.isRailShown ? "translate-x-(--sidebar-rail-toggle-shift)" : ""} ${resizeClassName(collapse)}`}
        >
          <SidebarToggleButton
            ref={toggleRef}
            isCollapsed={collapse.isCollapsed}
            onToggle={onToggleCollapsed}
          />
        </div>
        {collapse.isRailShown ? (
          <h2 className="sr-only">Your library</h2>
        ) : (
          <div className={`flex flex-1 items-center gap-1 ${fadeClassName(collapse)}`}>
            <h2 className="flex-1 font-display text-xl font-bold tracking-tight">Your library</h2>
            <MenuButton
              label="Folder options"
              icon={FolderCog}
              items={foldersFileActions.actions}
            />
          </div>
        )}
      </div>
      {collapse.isRailShown ? null : (
        <div className={fadeClassName(collapse)}>
          <FoldersFileOutcomeMessage outcome={foldersFileActions.outcome} />
        </div>
      )}
    </div>
  )
}
