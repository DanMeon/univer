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

import type { Injector, IWorkbookData, Univer } from '@univerjs/core';
import { LocaleType } from '@univerjs/core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ISheetClipboardService } from '../clipboard.service';
import { clipboardTestBed } from './clipboard-test-bed';

// Modified by Carenode, 2026 — CNT-5801: added file, a merged cell's copied style takes only the right and bottom
// borders of its last cell. The paste keeps the last value of each property, so the last cell's font, colour,
// underline, strikethrough and fill must not be in the copied `style` at all.

const LAST_CELL_FACE = {
    ff: 'Times New Roman',
    fs: 11,
    bl: 1,
    it: 1,
    cl: { rgb: '#ff0000' },
    ul: { s: 1 },
    st: { s: 1 },
    bg: { rgb: '#ffff00' },
};

const ALL_BORDERS = { t: { s: 1, cl: { rgb: '#000000' } }, l: { s: 1, cl: { rgb: '#000000' } }, r: { s: 1, cl: { rgb: '#000000' } }, b: { s: 1, cl: { rgb: '#000000' } } };

function workbook(anchorStyle: Record<string, unknown> | undefined, lastBorders: Record<string, unknown>): IWorkbookData {
    return {
        id: 'test',
        appVersion: '3.0.0-alpha',
        sheets: {
            sheet1: {
                id: 'sheet1',
                cellData: {
                    0: {
                        0: { v: 'ANCHOR', ...(anchorStyle ? { s: anchorStyle } : {}) },
                        2: {
                            s: {
                                ...LAST_CELL_FACE,
                                bd: lastBorders,
                            },
                        },
                    },
                },
                mergeData: [{ startRow: 0, endRow: 0, startColumn: 0, endColumn: 2 }],
            },
        },
        locale: LocaleType.ZH_CN,
        name: '',
        sheetOrder: [],
        styles: {},
    } as unknown as IWorkbookData;
}

function mergedTd(html: string): string {
    const td = html.match(/<td[^>]*colspan="3"[^>]*>/)?.[0];
    expect(td, 'the merge is copied as one cell with colspan 3').toBeTruthy();
    return td!;
}

function styleOf(td: string): string {
    return td.match(/style="([^"]*)"/)?.[1] ?? '';
}

function expectNoLastCellFace(style: string): void {
    for (const css of ['Times New Roman', 'font-size: 11pt', 'font-weight', 'font-style', '#ff0000', 'text-decoration', 'background']) {
        expect(style, css).not.toContain(css);
    }
}

describe('Copy a merged cell', () => {
    let univer: Univer;
    let get: Injector['get'];

    function copiedTd(anchorStyle: Record<string, unknown> | undefined, lastBorders: Record<string, unknown> = ALL_BORDERS): string {
        const testBed = clipboardTestBed(workbook(anchorStyle, lastBorders));
        univer = testBed.univer;
        get = testBed.get;
        const range = { startRow: 0, startColumn: 0, endRow: 0, endColumn: 2 };
        const { html } = get(ISheetClipboardService).generateCopyContent('test', 'sheet1', range)!;
        return mergedTd(html);
    }

    beforeEach(() => {
        univer = undefined as unknown as Univer;
    });

    afterEach(() => {
        univer?.dispose();
    });

    it('keeps the top-left cell face and takes only the right and bottom borders of the last cell', () => {
        const style = styleOf(copiedTd({ ff: '궁서', fs: 15 }));

        expect(style).toContain('font-family: 궁서');
        expect(style).toContain('font-size: 15pt');
        expectNoLastCellFace(style);
        expect(style).toContain('border-right: 0.5pt solid #000000');
        expect(style).toContain('border-bottom: 0.5pt solid #000000');
        expect(style).not.toContain('border-top');
        expect(style).not.toContain('border-left');
    });

    it('takes only the borders of the last cell when the top-left cell has no style', () => {
        const style = styleOf(copiedTd(undefined));

        expectNoLastCellFace(style);
        expect(style).toContain('border-right: 0.5pt solid #000000');
        expect(style).toContain('border-bottom: 0.5pt solid #000000');
        expect(style).not.toContain('border-top');
        expect(style).not.toContain('border-left');
    });

    it('adds nothing from the last cell when it has no right or bottom border', () => {
        const topLeftOnly = { t: { s: 1, cl: { rgb: '#000000' } }, l: { s: 1, cl: { rgb: '#000000' } } };
        const anchorStyle = { ff: '궁서', fs: 15 };
        const alone = styleOf(copiedTd(anchorStyle, {}));

        expect(styleOf(copiedTd(anchorStyle, topLeftOnly))).toBe(alone);
        expect(alone).not.toContain(';;');
        expect(alone.trim().endsWith(';')).toBe(true);
        expectNoLastCellFace(alone);
        expect(copiedTd(undefined, topLeftOnly), 'no style attribute when neither cell lends one').not.toContain('style=');
    });
});
