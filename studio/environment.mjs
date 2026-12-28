// Existing installations may still set the original environment variables.
// Consult the current environment on every call so a late .env load is visible.
export function studioSetting(name, env = process.env) {
  return env['SUN_STUDIO_' + name] ?? env['SUNNY_' + name];
}
