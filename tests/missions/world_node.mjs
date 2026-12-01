// טעינת העולם ב-Node (לבדיקות ולמחולל הפעילויות): world.json + החלקים, רשת הכבישים, ו-env לפענוח מקומות.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { mergeWorldPart } from '../../src/shared/worldload.js';
import { isWater, heightAt } from '../../src/shared/terrain.js';
import { createRoadNet } from '../../src/systems/missions/roadnet.js';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));

export function loadWorld() {
  const dir = path.join(ROOT, 'data/world');
  const w = JSON.parse(fs.readFileSync(path.join(dir, 'world.json'), 'utf8'));
  for (const p of w.parts || []) mergeWorldPart(w, JSON.parse(fs.readFileSync(path.join(dir, p), 'utf8')));
  return w;
}

export function makeEnv(world, overrides = null) {
  const net = createRoadNet(world.roads);
  const pois = new Map((world.poi || []).map((p) => [p.id, p]));
  return { world, net, isWater, heightAt, poi: (id) => pois.get(id) || null, overrides };
}
