import { useEffect } from "react"
import { useProjectStore } from "./stores/useProjectStore"
import { useSettingsStore } from "./stores/useSettingsStore"
import { useUIStore } from "./stores/useUIStore"
import { useNpmLog } from "./hooks/useNpmLog"
import { useKeyboard } from "./hooks/useKeyboard"
import { WelcomeScreen } from "./components/WelcomeScreen"
import { Workspace } from "./components/Workspace"
import { SettingsDialog } from "./components/settings/SettingsDialog"
import { Toast } from "./components/common/Toast"

function App() {
  const screen = useProjectStore((s) => s.screen)
  const detectEnv = useProjectStore((s) => s.detectEnv)
  const initSettings = useSettingsStore((s) => s.initSettings)
  const activeOverlay = useUIStore((s) => s.activeOverlay)

  useNpmLog()
  useKeyboard()

  useEffect(() => {
    detectEnv().finally(() => {
      initSettings()
    })
  }, [detectEnv, initSettings])

  return (
    <div className="h-screen w-screen bg-paper-0 text-text-primary flex flex-col overflow-hidden">
      {screen === "welcome" && <WelcomeScreen />}
      {screen === "workbench" && <Workspace />}
      {screen === "no-package-json" && <WelcomeScreen />}

      {activeOverlay === "settings" && <SettingsDialog />}
      <Toast />
    </div>
  )
}

export default App
