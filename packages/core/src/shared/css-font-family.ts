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

// Modified by Carenode, 2026 — CNT-5801: added file, the first family of a CSS font-family value, unquoted, for a pasted cell style's `ff`.

const CSS_WIDE_KEYWORDS = new Set(['inherit', 'initial', 'unset', 'revert', 'revert-layer']);

/**
 * The first family name of a CSS `font-family` value, unquoted — the name a cell style's `ff` holds.
 *
 * Pasted HTML gives the value as the browser serializes it: Chrome quotes a name with a space
 * (`"맑은 고딕"`) and Excel's clipboard HTML gives a list (`"맑은 고딕", monospace`). Storing that
 * value as `ff` kept the quotes and the fallbacks in the style, so an xlsx export wrote a font name
 * no font has. Returns `undefined` when the value names no family — empty, a CSS-wide keyword
 * (`inherit`, which would otherwise override the inherited font with a name no font has) or a
 * `var()` reference.
 */
export function firstCssFontFamily(value: string): string | undefined {
    const text = value.trim();
    if (text.startsWith('"') || text.startsWith("'")) {
        const quote = text[0];
        let name = '';
        for (let i = 1; i < text.length; i++) {
            const char = text[i];
            if (char === '\\' && i + 1 < text.length) {
                name += text[++i];
                continue;
            }
            if (char === quote) {
                break;
            }
            name += char;
        }
        const family = name.trim();
        return family || undefined;
    }

    if (/^var\(/i.test(text)) {
        return undefined;
    }

    const family = text.split(',')[0].trim().replace(/\s+/g, ' ');
    if (CSS_WIDE_KEYWORDS.has(family.toLowerCase())) {
        return undefined;
    }
    return family || undefined;
}
