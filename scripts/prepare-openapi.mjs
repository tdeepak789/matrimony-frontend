// ASP.NET lists a wildcard "application/*+json" media type next to "application/json".
// The client generator would send that literal wildcard as the Content-Type header, so drop it.
import { readFileSync, writeFileSync } from 'node:fs';

const file = new URL('../openapi/openapi.json', import.meta.url);
const spec = JSON.parse(readFileSync(file, 'utf8'));

const strip = (node) => {
  if (Array.isArray(node)) return node.forEach(strip);
  if (node && typeof node === 'object') {
    for (const key of Object.keys(node)) {
      if (key === 'application/*+json') delete node[key];
      else strip(node[key]);
    }
  }
};
strip(spec);
writeFileSync(file, JSON.stringify(spec, null, 2) + '\n');
