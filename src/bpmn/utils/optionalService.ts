// A diagram-js service that may not be mounted: the injector throws for one it has no provider for.
export function optionalService(service: (name: string) => unknown, name: string): unknown {
  try {
    return service(name) ?? null
  } catch {
    return null
  }
}
