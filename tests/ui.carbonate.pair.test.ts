import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import type { ParamType } from '../src/engine';
import { PairPicker } from '../src/ui/modules/carbonate/PairPicker';

it.each(['pCO2', 'fCO2'] as const)('keeps the %s slot editable and blocks dependent choices in the other slot', (gas) => {
  const pair: [ParamType, ParamType] = ['alkalinity', gas];
  const html = renderToStaticMarkup(createElement(PairPicker, {
    pair,
    onChange: () => {},
    children: (type) => createElement('input', { 'aria-label': type }),
  }));
  const [first, second] = Array.from(html.matchAll(/<select\b[^>]*>(.*?)<\/select>/g), (match) => match[1]);
  expect(first).toContain('value="pCO2" disabled');
  expect(first).toContain('value="fCO2" disabled');
  expect(second).toContain('value="alkalinity" disabled');
  expect(second).not.toContain('value="pCO2" disabled');
  expect(second).not.toContain('value="fCO2" disabled');
});
