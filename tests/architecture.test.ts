import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : p.endsWith('.ts') || p.endsWith('.tsx') ? [p] : [];
  });
}

const imports = (src: string) => [...src.matchAll(/from\s+['"]([^'"]+)['"]/g)].map((m) => m[1]!);
const code = (src: string) => src.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');

describe('architecture rules', () => {
  it('engine imports only content and brain types', () => {
    for (const f of files('src/engine')) {
      for (const i of imports(readFileSync(f, 'utf8'))) {
        const ok = i.startsWith('./') || i.startsWith('../content') || i === '../brain/types';
        expect(ok, `${f} imports ${i}`).toBe(true);
      }
    }
  });

  it('engine and content do not touch the DOM or Math.random', () => {
    for (const f of [...files('src/engine'), ...files('src/content')]) {
      const c = code(readFileSync(f, 'utf8'));
      expect(c, f).not.toMatch(/Math\.random/);
      // Browser globals (a field called `window` on the flat is fine).
      expect(c, f).not.toMatch(/(?<![.\w])(document|window|localStorage)\s*[.[]|\brequestAnimationFrame\b/);
      expect(c, f).not.toMatch(/performance\.now|Date\.now/);
    }
  });

  it('content does not import from other layers', () => {
    for (const f of files('src/content')) {
      for (const i of imports(readFileSync(f, 'utf8'))) expect(i.startsWith('./'), `${f} imports ${i}`).toBe(true);
    }
  });

  it('the prototype is untouched', () => {
    const hash = createHash('sha256').update(readFileSync('prototype.html')).digest('hex');
    expect(hash).toBe('7d0f832e7e44795a3d38b5e593995560fc4cdd2679c65dd454c1cb5fa10e117a');
  });
});
