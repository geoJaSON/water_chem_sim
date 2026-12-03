/** Global settings: constant set, atmosphere, working conditions; persisted to localStorage ('wcs.settings.v1'). */
export {
  SETTINGS_STORAGE_KEY,
  SettingsProvider,
  defaultSettings,
  sanitizeSettings,
  useSettings,
  withAtmosphere,
  type Settings,
  type SettingsContextValue,
} from './SettingsContext';
export {
  ATMOSPHERE_LIMITS,
  ATMOSPHERE_LIMITS_TEXT,
  DEFAULT_ATMOSPHERE,
  sanitizeAtmosphere,
  validAtmospherePatch,
  validAtmosphereValue,
  type AtmosphereSettings,
} from './atmosphere';
export { SettingsDrawer } from './SettingsDrawer';
export * from './optionInfo';
