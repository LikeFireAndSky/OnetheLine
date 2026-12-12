import { normalizeIsbn } from '@/shared/lib/isbn';

// 서재에 이미 있는 책 (BookId는 예전 네이버 형식일 수 있음)
type ExistingBook = {
	BookId: string;
	Category?: string;
};

// 'ISBN10 ISBN13' 같은 문자열에서 유효한 ISBN들을 꺼냄
const toIsbnSet = (raw: string): Set<string> =>
	new Set(
		raw
			.split(/[\s,]+/)
			.map(token => normalizeIsbn(token))
			.filter((isbn): isbn is string => isbn !== null),
	);

/**
 * 검색에서 고른 책을 저장할 BookId 결정
 * - 서재에 같은 ISBN의 책이 이미 있으면 그 BookId를 그대로 사용
 *   (예전 네이버 형식과 카카오 형식이 달라도 같은 책의 문장이 한 권으로 모이도록)
 * - 없으면 ISBN13(없으면 ISBN10)으로 정리한 값을 사용
 */
export const resolveBookId = <T extends ExistingBook>(
	selectedIsbn: string,
	existingBooks: T[],
): { bookId: string; existingBook?: T } => {
	const selected = toIsbnSet(selectedIsbn ?? '');
	if (selected.size === 0) return { bookId: (selectedIsbn ?? '').trim() };

	const existingBook = existingBooks.find(book =>
		Array.from(toIsbnSet(book.BookId ?? '')).some(isbn => selected.has(isbn)),
	);
	if (existingBook) return { bookId: existingBook.BookId, existingBook };

	return { bookId: normalizeIsbn(selectedIsbn) ?? selectedIsbn.trim() };
};
