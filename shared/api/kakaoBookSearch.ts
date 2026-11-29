// 카카오(다음) 책 검색 API (서버 전용)
// 네이버 책 검색 API가 종료되어 대체 (NAVER API HUB에는 책 검색이 제공되지 않음)
// https://developers.kakao.com/docs/ko/daum-search/dev-guide#search-book

const KAKAO_BOOK_SEARCH_URL = 'https://dapi.kakao.com/v3/search/book';
const UPSTREAM_TIMEOUT_MS = 5000;

// 카카오 응답의 도서 문서
export type KakaoBookDocument = {
	title?: string;
	contents?: string;
	url?: string;
	// ISBN10, ISBN13이 모두 있으면 공백으로 구분 (예: '8996991341 9788996991342')
	isbn?: string;
	// ISO 8601 (예: '2014-11-17T00:00:00.000+09:00')
	datetime?: string;
	authors?: string[];
	publisher?: string;
	thumbnail?: string;
};

// 클라이언트가 쓰는 검색 결과 형식 (기존 네이버 응답과 같은 필드 이름 유지)
export type BookSearchItem = {
	title: string;
	author: string;
	publisher: string;
	isbn: string;
	// YYYYMMDD (기존 데이터와 같은 형식)
	pubdate: string;
	image: string;
	description: string;
	link: string;
};

// '2014-11-17T00:00:00.000+09:00' → '20141117'
const toPubdate = (datetime: unknown): string =>
	typeof datetime === 'string' && /^\d{4}-\d{2}-\d{2}/.test(datetime)
		? datetime.slice(0, 10).replace(/-/g, '')
		: '';

// http 표지는 혼합 콘텐츠로 막히므로 https만 사용
const toHttpsImage = (url: unknown): string =>
	typeof url === 'string' && url.startsWith('https://') ? url : '';

export const toBookSearchItem = (doc: KakaoBookDocument): BookSearchItem => ({
	title: doc.title ?? '',
	author: (doc.authors ?? []).filter(Boolean).join(', '),
	publisher: doc.publisher ?? '',
	isbn: (doc.isbn ?? '').trim(),
	pubdate: toPubdate(doc.datetime),
	image: toHttpsImage(doc.thumbnail),
	description: doc.contents ?? '',
	link: doc.url ?? '',
});

type SearchResult =
	{ ok: true; items: BookSearchItem[] } | { ok: false; status: number };

/**
 * 카카오 책 검색 호출
 * - 실패해도 예외를 던지지 않고 상태 코드만 돌려줌 (응답 본문/키는 기록하지 않음)
 */
export const searchKakaoBooks = async ({
	query,
	apiKey,
	size = 10,
	target,
}: {
	query: string;
	apiKey: string;
	size?: number;
	target?: 'title' | 'isbn' | 'publisher' | 'person';
}): Promise<SearchResult> => {
	const params = new URLSearchParams({
		query,
		size: String(size),
		sort: 'accuracy',
	});
	if (target) params.set('target', target);

	try {
		const response = await fetch(`${KAKAO_BOOK_SEARCH_URL}?${params}`, {
			method: 'GET',
			headers: { Authorization: `KakaoAK ${apiKey}` },
			signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
		});
		if (!response.ok) return { ok: false, status: response.status };

		const body = await response.json();
		const documents: KakaoBookDocument[] = Array.isArray(body?.documents)
			? body.documents
			: [];
		return { ok: true, items: documents.map(toBookSearchItem) };
	} catch (error) {
		console.error(
			'Kakao book search request error',
			error instanceof Error ? error.name : 'UnknownError',
		);
		return { ok: false, status: 0 };
	}
};
