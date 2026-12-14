import type { CollectionManifest, MachineDef } from "../types/machine";

export async function loadCollection(): Promise<CollectionManifest> {
  const res = await fetch("/machines/index.json");
  if (!res.ok) throw new Error("Failed to load machine collection");
  return res.json() as Promise<CollectionManifest>;
}

export async function loadMachine(id: string): Promise<MachineDef> {
  const res = await fetch(`/machines/${id}/machine.json`);
  if (!res.ok) throw new Error(`Machine not found: ${id}`);
  const machine = (await res.json()) as MachineDef;
  if (machine.art) {
    const base = `/machines/${id}/`;
    if (machine.art.backglass) machine.art.backglass = base + machine.art.backglass;
    if (machine.art.layers) {
      for (const key of Object.keys(machine.art.layers)) {
        machine.art.layers[key] = base + machine.art.layers[key];
      }
    }
    if (machine.art.sprites) {
      for (const key of Object.keys(machine.art.sprites)) {
        machine.art.sprites[key] = base + machine.art.sprites[key];
      }
    }
  }
  return machine;
}

export function resolveMachineAsset(machineId: string, relative: string) {
  return `/machines/${machineId}/${relative}`;
}