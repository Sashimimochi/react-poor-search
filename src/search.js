import { distance } from 'fastest-levenshtein';
import { trigram } from 'n-gram';

export const DEFAULT_THRESHOLD = 1;

// マッチの段。数字が小さいほど強いマッチ。
export const MATCH_TIER = {
    EXACT: 0, // 完全一致
    PREFIX: 1, // 前方一致
    SUFFIX: 2, // 後方一致
    SUBSTRING: 3, // 部分一致
    FUZZY: 4, // 曖昧検索
};

// 検索方法。UIから指定する。allはすべての段を強い順に調べる。
export const SEARCH_MODE = {
    ALL: 'all',
    EXACT: 'exact',
    PREFIX: 'prefix',
    SUFFIX: 'suffix',
    SUBSTRING: 'substring',
    FUZZY: 'fuzzy',
};

// 検索対象のテキストを正規化する（小文字化）。null/undefinedは空文字にする。
export function normalizeText(text) {
    if (text === null || typeof text === 'undefined') {
        return '';
    }
    return String(text).toLowerCase();
}

// テキストをトライグラムに分ける。3文字未満などでトークンができないときはテキスト全体を1トークンにする。
export function tokenizeText(text) {
    const normalizedText = normalizeText(text);
    if (normalizedText.length === 0) {
        return [];
    }

    const tokens = trigram(normalizedText);
    return tokens.length > 0 ? tokens : [normalizedText];
}

// 曖昧検索のスコア。キーワードの各トークンと対象の各トークンのレーベンシュタイン距離の最小値。
export function fuzzyDistance(targetTokens = [], keywordTokens) {
    const distances = [];

    keywordTokens.forEach((keywordToken) => {
        targetTokens.forEach((targetToken) => {
            distances.push(distance(targetToken, keywordToken));
        });
    });

    if (distances.length === 0) {
        return Infinity;
    }
    return distances.reduce((a, b) => Math.min(a, b));
}

// 1件のセルに対するマッチを判定する。マッチしないときはnullを返す。
// modeがallのときは完全一致・前方一致・後方一致・部分一致の順に調べ、どれにも当てはまらないときだけ曖昧検索（編集距離）を使う。
// modeが単独の検索方法のときは、その方法だけをチェックする。
export function matchCell(targetText, keyword, targetTokens, keywordTokens, threshold, mode = SEARCH_MODE.ALL) {
    const normalizedTarget = normalizeText(targetText);
    const normalizedKeyword = normalizeText(keyword);

    if (normalizedKeyword.length === 0) {
        return null;
    }
    if ((mode === SEARCH_MODE.ALL || mode === SEARCH_MODE.EXACT) && normalizedTarget === normalizedKeyword) {
        return { tier: MATCH_TIER.EXACT, score: 0 };
    }
    if ((mode === SEARCH_MODE.ALL || mode === SEARCH_MODE.PREFIX) && normalizedTarget.startsWith(normalizedKeyword)) {
        return { tier: MATCH_TIER.PREFIX, score: 0 };
    }
    if ((mode === SEARCH_MODE.ALL || mode === SEARCH_MODE.SUFFIX) && normalizedTarget.endsWith(normalizedKeyword)) {
        return { tier: MATCH_TIER.SUFFIX, score: 0 };
    }
    if ((mode === SEARCH_MODE.ALL || mode === SEARCH_MODE.SUBSTRING) && normalizedTarget.includes(normalizedKeyword)) {
        return { tier: MATCH_TIER.SUBSTRING, score: 0 };
    }
    if (mode === SEARCH_MODE.ALL || mode === SEARCH_MODE.FUZZY) {
        const score = fuzzyDistance(targetTokens, keywordTokens);
        if (score <= threshold) {
            return { tier: MATCH_TIER.FUZZY, score };
        }
    }
    return null;
}

// ドキュメント群を検索する。段の順に並べ、同じ段では元の行順を保つ（曖昧検索だけ距離順）。
export function searchDocuments({ tokenizedExcelData, excelData, keyword, searchTarget, threshold = DEFAULT_THRESHOLD, mode = SEARCH_MODE.ALL }) {
    const keywordTokens = tokenizeText(keyword);

    if (keywordTokens.length === 0 || !searchTarget) {
        return [];
    }

    const matched = [];
    tokenizedExcelData.forEach((doc, index) => {
        const result = matchCell(excelData[index][searchTarget], keyword, doc[searchTarget], keywordTokens, threshold, mode);
        if (result !== null) {
            matched.push({ index, tier: result.tier, score: result.score });
        }
    });

    matched.sort((a, b) => {
        if (a.tier !== b.tier) {
            return a.tier - b.tier;
        }
        if (a.tier === MATCH_TIER.FUZZY) {
            return a.score - b.score;
        }
        return a.index - b.index;
    });

    return matched.map(({ index }) => excelData[index]);
}
