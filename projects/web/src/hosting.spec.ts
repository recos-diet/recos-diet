/*
 * Copyright (c) 2026. Yann D'Isanto
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {routes} from './app/app.routes';

// While both hosts serve the site, the Apache configuration of IONOS (.htaccess) and the one of Cloudflare Pages
// (_headers, _redirects) must stay aligned: a route missing from _redirects answers 404 on Pages only, a header
// changed on one side only goes unnoticed until the switch. The files are read from the sources, the specs run from
// the root of the workspace
const readSource = (name: string) => readFileSync(resolve('projects/web/src', name), 'utf-8');

interface HeaderRule {
  pattern: string;
  headers: Map<string, string>;
  detached: string[];
}

// the meaningful lines: neither blank nor comment
const meaningfulLines = (text: string) => text.split(/\r?\n/).filter(line => line.trim() && !line.trim().startsWith('#'));

const parseHeaderRules = (text: string): HeaderRule[] => {
  const rules: HeaderRule[] = [];
  meaningfulLines(text).forEach(line => {
    const header = line.trim();
    if (!/^\s/.test(line)) {
      rules.push({pattern: header, headers: new Map(), detached: []});
    } else if (header.startsWith('! ')) {
      rules[rules.length - 1].detached.push(header.slice(2).toLowerCase());
    } else {
      const separator = header.indexOf(':');
      rules[rules.length - 1].headers.set(header.slice(0, separator).trim().toLowerCase(), header.slice(separator + 1).trim());
    }
  });
  return rules;
};

// `Header [always] set <name> "<value>"`, whatever the condition that follows
const parseApacheHeaders = (text: string) => [...text.matchAll(/^\s*Header (?:always )?set (\S+) "([^"]*)"/gm)]
  .map(([, name, value]) => ({name: name.toLowerCase(), value}));

describe('Cloudflare Pages configuration', () => {
  const htaccess = readSource('.htaccess');
  const apacheHeaders = parseApacheHeaders(htaccess);
  const headerRules = parseHeaderRules(readSource('_headers'));
  const routePaths = routes.map(route => route.path).filter(path => path && path !== '**').map(path => `/${path}`);

  it('should rewrite each route of the application, and nothing else, to the application', () => {
    const rewrites = meaningfulLines(readSource('_redirects')).map(line => line.trim().split(/\s+/));

    expect(rewrites).toEqual(routePaths.map(path => [path, '/', '200']));
  });

  it('should set the security headers of .htaccess on every url', () => {
    const everyUrl = headerRules.find(rule => rule.pattern === '/*');
    const securityHeaders = apacheHeaders.filter(({name}) => name !== 'cache-control');

    expect(securityHeaders.length).toBeGreaterThan(0);
    securityHeaders.forEach(({name, value}) => expect(everyUrl?.headers.get(name), name).toBe(value));
    expect(everyUrl?.detached).toEqual(['access-control-allow-origin']);
  });

  it('should revalidate index.html on every load, at the root and on each route', () => {
    const revalidation = 'no-cache, must-revalidate';
    expect(apacheHeaders).toContainEqual({name: 'cache-control', value: revalidation});

    ['/', ...routePaths].forEach(path => {
      const rule = headerRules.find(headerRule => headerRule.pattern === path);
      expect(rule?.headers.get('cache-control'), path).toBe(revalidation);
    });
  });

  it('should only use the Cache-Control values of .htaccess', () => {
    const apacheValues = apacheHeaders.filter(({name}) => name === 'cache-control').map(({value}) => value);
    const pagesValues = headerRules.map(rule => rule.headers.get('cache-control')).filter(value => value !== undefined);

    expect(new Set(pagesValues)).toEqual(new Set(apacheValues));
  });

  it('should keep only the *.pages.dev addresses out of search engines', () => {
    const noindexPatterns = headerRules.filter(rule => rule.headers.get('x-robots-tag') === 'noindex')
      .map(rule => rule.pattern);

    expect(noindexPatterns).toEqual(['https://:project.pages.dev/*', 'https://:version.:project.pages.dev/*']);
  });
});
