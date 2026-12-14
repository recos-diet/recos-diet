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

import {FrNumberPipe} from './fr-number.pipe';

// DC-14 of docs/regles-recommandations.md: a decimal comma, no trailing zero, at most the given decimals.
describe('FrNumberPipe', () => {

  const pipe = new FrNumberPipe();

  [
    {value: 9, digits: 1, expected: '9'},
    {value: 0.4, digits: 1, expected: '0,4'},
    {value: 6.1714, digits: 1, expected: '6,2'},
    {value: 0.30857, digits: 2, expected: '0,31'},
    {value: 1.0029, digits: 2, expected: '1'},
    {value: 19.44, digits: 0, expected: '19'},
    {value: 1404, digits: 0, expected: '1 404'},
  ].forEach(({value, digits, expected}) => {
    it(`should format ${value} with at most ${digits} decimals as ${expected}`, () => {
      expect(pipe.transform(value, digits)).toBe(expected);
    });
  });

  it('should format without decimals by default', () => {
    expect(pipe.transform(267.6)).toBe('268');
  });

  it('should format an unknown value as an empty text', () => {
    expect(pipe.transform(undefined, 1)).toBe('');
  });
});
