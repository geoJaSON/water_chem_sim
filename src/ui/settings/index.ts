/** Global settings: constant set, atmosphere, working conditions; persisted to localStorage ('wcs.settings.v1'). */
export {
  DEFAULT_ATMOSPHERE,
  SETTINGS_STORAGE_KEY,
  SettingsProvider,
  defaultSettings,
  sanitizeSettings,
  useSettings,
  type AtmosphereSettings,
  type Settings,
  type SettingsContextValue,
} from './SettingsContext';
export { SettingsDrawer } from './SettingsDrawer';
export * from './optionInfo';
