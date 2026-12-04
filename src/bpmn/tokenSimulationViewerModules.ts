import tokenSimulationViewer from 'bpmn-js-token-simulation/lib/viewer'
import { AccentScopeColors } from './AccentScopeColors'

export const silencedNotificationsModule = { notifications: ['value', { showNotification: () => {} }] }

// Goes after the token simulation module: its `coloredScopes` replaces the plugin's random colours.
export const accentScopeColorsModule = { coloredScopes: ['type', AccentScopeColors] }

export const tokenSimulationViewerModules = [tokenSimulationViewer, silencedNotificationsModule, accentScopeColorsModule]
