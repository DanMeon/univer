/**
 * Copyright 2023-present DreamNum Co., Ltd.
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

// Modified by Carenode, 2026 — CNT-5801: added file, tests of `firstCssFontFamily`.

import { describe, expect, it } from 'vitest';
import { firstCssFontFamily } from '../css-font-family';

describe('firstCssFontFamily', () => {
    it('unquotes a name the browser serialized with quotes', () => {
        expect(firstCssFontFamily('"맑은 고딕"')).toBe('맑은 고딕');
        expect(firstCssFontFamily("'Times New Roman'")).toBe('Times New Roman');
    });

    it('takes the first family of a list, as Excel clipboard HTML gives it', () => {
        expect(firstCssFontFamily('"맑은 고딕", monospace')).toBe('맑은 고딕');
        expect(firstCssFontFamily('Arial, sans-serif')).toBe('Arial');
    });

    it('keeps an unquoted name as written, spaces collapsed', () => {
        expect(firstCssFontFamily('Arial')).toBe('Arial');
        expect(firstCssFontFamily('  맑은   고딕 ')).toBe('맑은 고딕');
    });

    it('reads escapes and commas inside a quoted name', () => {
        expect(firstCssFontFamily('"A \\"B\\", C", serif')).toBe('A "B", C');
    });

    it('answers undefined when no family is named', () => {
        expect(firstCssFontFamily('')).toBeUndefined();
        expect(firstCssFontFamily('  ')).toBeUndefined();
        expect(firstCssFontFamily('""')).toBeUndefined();
        expect(firstCssFontFamily('inherit')).toBeUndefined();
        expect(firstCssFontFamily('Initial')).toBeUndefined();
        expect(firstCssFontFamily('var(--font, Arial)')).toBeUndefined();
    });

    it('keeps a quoted keyword, which is a font name', () => {
        expect(firstCssFontFamily('"inherit"')).toBe('inherit');
    });
});
