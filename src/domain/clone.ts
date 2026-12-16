// App state is JSON data. This also works on Hermes, without structuredClone support.
export function cloneData<T>(value: T): T {
  return JSON.parse(JSON.stringify(value));
}
