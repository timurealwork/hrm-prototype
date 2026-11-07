import * as React from "react"

const MOBILE_BREAKPOINT = 768

/**
 * Режим устройства HRM-оболочки. В прототипе «Телефон» — рамка 375 на широком окне:
 * `isMobile` задаётся явно, а оверлеи (Sheet, Drawer, Dialog) рендерятся в `container` рамки.
 */
type HrmDevice = { isMobile?: boolean; container?: HTMLElement | null }

const HrmDeviceContext = React.createContext<HrmDevice>({})

export function HrmDeviceProvider({
  value,
  children,
}: {
  value: HrmDevice
  children: React.ReactNode
}) {
  return React.createElement(HrmDeviceContext.Provider, { value }, children)
}

/** Куда порталить оверлеи: рамка телефона в прототипе или body. */
export function useHrmPortalContainer() {
  return React.useContext(HrmDeviceContext).container ?? undefined
}

export function useIsMobile() {
  const forced = React.useContext(HrmDeviceContext).isMobile
  const [isMobile, setIsMobile] = React.useState<boolean | undefined>(undefined)

  React.useEffect(() => {
    const mql = window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT - 1}px)`)
    const onChange = () => {
      setIsMobile(window.innerWidth < MOBILE_BREAKPOINT)
    }
    mql.addEventListener("change", onChange)
    setIsMobile(window.innerWidth < MOBILE_BREAKPOINT)
    return () => mql.removeEventListener("change", onChange)
  }, [])

  return forced ?? !!isMobile
}
