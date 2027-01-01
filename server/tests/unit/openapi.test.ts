import fs from 'fs';
import path from 'path';
import { ROUTES } from '../../src/docs/openapi';

it('documents every mounted route', () => {
  const src = path.join(__dirname, '../../src');
  const app = fs.readFileSync(path.join(src, 'app.ts'), 'utf8');
  const mounted: string[] = [];
  for (const [, prefix, name] of app.matchAll(/app\.use\('\/api\/(\w+)', (\w+)Routes\)/g)) {
    const file = fs.readFileSync(path.join(src, `routes/${name}.routes.ts`), 'utf8');
    for (const [, method, route] of file.matchAll(/router\.(get|post|patch|delete)\(\s*'([^']*)'/g)) {
      const full = `/${prefix}${route === '/' ? '' : route}`.replace(/:(\w+)/g, '{$1}');
      mounted.push(`${method} ${full}`);
    }
  }
  expect(mounted.length).toBeGreaterThan(50);
  expect(ROUTES.map(([method, p]) => `${method} ${p}`).sort()).toEqual(mounted.sort());
});
