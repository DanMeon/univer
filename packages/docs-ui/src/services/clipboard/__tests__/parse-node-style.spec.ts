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

// Modified by Carenode, 2026 — CNT-5801: added file, a pasted text run's `ff` is the first font family, unquoted.

import { describe, expect, it } from 'vitest';
import { extractNodeStyle } from '../html-to-udm/parse-node-style';

describe('extractNodeStyle font-family', () => {
    it('stores the first family unquoted', () => {
        const span = document.createElement('span');
        span.setAttribute('style', 'font-family: "맑은 고딕", monospace');
        expect(extractNodeStyle(span).ff).toBe('맑은 고딕');

        span.setAttribute('style', "font-family: 'Times New Roman'");
        expect(extractNodeStyle(span).ff).toBe('Times New Roman');
    });
});
