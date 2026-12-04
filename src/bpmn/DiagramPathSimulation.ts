import type { NumberRange, PathSimulation, PathVariable, Scenario, SimulatedPath, Variables } from '@emaarco/bpmn-js-data-simulation'
import { GatewayNotices } from './GatewayNotices'
import type { PathSimulationTarget } from './PathSimulationTarget'

interface ElementRegistry {
  get(id: string): { businessObject: { name?: unknown } } | undefined
}

type ServiceLookup = (name: string) => unknown

/**
 * The path simulation of a bpmn-js viewer or modeler that has the PathSimulationModule: marks the path, and the
 * gateways it stops at with their reason.
 */
export class DiagramPathSimulation implements PathSimulationTarget {
  private notices: GatewayNotices | null = null

  constructor(private readonly service: ServiceLookup) {}

  simulate(variables: Variables): SimulatedPath {
    const path = this.pathSimulation().simulate(variables)
    this.gatewayNotices().show(path)
    return path
  }

  clear(): void {
    this.pathSimulation().clear()
    this.gatewayNotices().clear()
  }

  variablesReadByConditions(values: Variables, ranges?: Readonly<Record<string, Partial<NumberRange>>>): PathVariable[] {
    return this.pathSimulation().deriveVariables(values, { ranges })
  }

  variablesOf(scenario: Scenario | undefined, scenarios: readonly Scenario[]): Variables {
    return this.pathSimulation().variablesOf(scenario, scenarios)
  }

  elementName(id: string): string {
    const name = (this.service('elementRegistry') as ElementRegistry).get(id)?.businessObject.name
    return typeof name === 'string' && name.trim() ? name.trim() : id
  }

  private gatewayNotices(): GatewayNotices {
    this.notices ??= new GatewayNotices(this.service, id => this.elementName(id))
    return this.notices
  }

  private pathSimulation(): PathSimulation {
    return this.service('pathSimulation') as PathSimulation
  }
}
