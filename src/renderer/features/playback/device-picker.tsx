import { MonitorSpeaker } from "lucide-react"
import { use, useCallback, useEffect, useId, useRef, type RefObject } from "react"
import { buttonVariants } from "../../ui/button-variants"
import { cn } from "../../ui/class-names"
import { creditsLabelClassName } from "../../ui/credits-label-class-name"
import { overlayPanelClassName } from "../../ui/overlay-panel-class-name"
import { Tooltip } from "../../ui/tooltip"
import { isThisComputer, shownDeviceName } from "../this-computer/this-computer-device"
import { ThisComputerDeviceIdContext } from "../this-computer/this-computer-device-id-context"
import { DeviceList } from "./device-list"
import type { PlayerStateOrLoading } from "./use-player-state"

const deviceLabelFor = (playerState: PlayerStateOrLoading, thisComputerDeviceId: string | null) => {
  if (playerState.status === "active") {
    return `Playing on ${shownDeviceName(playerState.playback.device, thisComputerDeviceId)}`
  }
  if (playerState.status === "noActiveDevice") {
    return "No active device"
  }
  return "Devices"
}

interface DevicePickerProps {
  readonly playerState: PlayerStateOrLoading
  readonly isOpen: boolean
  readonly onOpenChange: (isOpen: boolean) => void
}

export function DevicePicker({ playerState, isOpen, onOpenChange }: DevicePickerProps) {
  const thisComputerDeviceId = use(ThisComputerDeviceIdContext)
  const deviceLabel = deviceLabelFor(playerState, thisComputerDeviceId)
  const isPlayingElsewhere =
    playerState.status === "active" &&
    !isThisComputer(playerState.playback.device, thisComputerDeviceId)
  const pickerRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)

  // The picker can also be opened from the bar's "no active device" message,
  // which disappears once a device is chosen, so focus always returns to the
  // picker's own button.
  const closeAndRestoreFocus = useCallback(() => {
    onOpenChange(false)
    buttonRef.current?.focus()
  }, [onOpenChange])

  // Stable callbacks keep the panel from re-adding its document listeners
  // every time a poll re-renders the bar.
  const close = useCallback(() => onOpenChange(false), [onOpenChange])

  return (
    <div ref={pickerRef} className="relative">
      <Tooltip label={deviceLabel} disabled={isOpen}>
        <button
          ref={buttonRef}
          type="button"
          aria-haspopup="dialog"
          aria-expanded={isOpen}
          aria-label={`Choose a device. ${deviceLabel}`}
          onClick={() => onOpenChange(!isOpen)}
          className={cn(
            buttonVariants({ variant: "ghost", size: "icon" }),
            "relative",
            isPlayingElsewhere &&
              "text-accent not-disabled:not-aria-disabled:hover:text-accent aria-expanded:text-accent",
          )}
        >
          <MonitorSpeaker aria-hidden size={20} />
          {/* Like shuffle's dot, it keeps the state from relying on color. */}
          {isPlayingElsewhere && (
            <span aria-hidden className="absolute bottom-0.5 size-1 rounded-full bg-accent" />
          )}
        </button>
      </Tooltip>
      {isOpen && (
        <DevicePickerPanel
          pickerRef={pickerRef}
          onClose={close}
          onCloseAndRestoreFocus={closeAndRestoreFocus}
        />
      )}
    </div>
  )
}

interface DevicePickerPanelProps {
  readonly pickerRef: RefObject<HTMLDivElement | null>
  readonly onClose: () => void
  readonly onCloseAndRestoreFocus: () => void
}

// Not a modal dialog: clicking or tabbing anywhere outside the picker closes
// it, and Escape closes it from the keyboard.
function DevicePickerPanel({ pickerRef, onClose, onCloseAndRestoreFocus }: DevicePickerPanelProps) {
  const headingId = useId()
  const panelRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    panelRef.current?.focus()
  }, [])

  useEffect(() => {
    const isOutsidePicker = (target: EventTarget | null) =>
      target instanceof Node && !pickerRef.current?.contains(target)
    const closeOnOutsideEvent = (event: Event) => {
      if (isOutsidePicker(event.target)) {
        onClose()
      }
    }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault()
        onCloseAndRestoreFocus()
      }
    }
    document.addEventListener("pointerdown", closeOnOutsideEvent)
    document.addEventListener("focusin", closeOnOutsideEvent)
    document.addEventListener("keydown", closeOnEscape)
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideEvent)
      document.removeEventListener("focusin", closeOnOutsideEvent)
      document.removeEventListener("keydown", closeOnEscape)
    }
  }, [pickerRef, onClose, onCloseAndRestoreFocus])

  return (
    <dialog
      ref={panelRef}
      open
      aria-labelledby={headingId}
      tabIndex={-1}
      className={`absolute right-0 bottom-full left-auto mb-3 flex w-80 flex-col gap-1 p-2 text-foreground ${overlayPanelClassName}`}
    >
      <h2 id={headingId} className={`px-3 pt-2 pb-1 ${creditsLabelClassName}`}>
        Connect to a device
      </h2>
      <DeviceList onDeviceChosen={onCloseAndRestoreFocus} />
    </dialog>
  )
}
