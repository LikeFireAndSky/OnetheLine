// useBookEnrollment.test.tsx
import { renderHook, act } from '@testing-library/react';
import useBookEnrollment from '../model/useBookEnrollment';

// 모킹: usePutReadingLog - mutate(data, { onSuccess, onError })에서 결과를 테스트가 정함
const mockMutate = jest.fn();
jest.mock('../api/usePutReadingLog', () => ({
	__esModule: true,
	usePutReadingLog: () => ({
		mutate: mockMutate,
		isPending: false,
	}),
}));

// 모킹: useGetBookInfo - 검색어가 있으면 결과 한 권
const mockSearchCalls: string[] = [];
jest.mock('../api/useGetBookInfo', () => ({
	__esModule: true,
	useGetBookInfo: (query: string) => {
		mockSearchCalls.push(query);
		return {
			data: query
				? {
						items: [
							{
								title: 'Test Book',
								isbn: '9781234567897',
								publisher: 'Test Publisher',
								author: 'Test Author',
								pubdate: '19990927',
								image: 'https://example.com/cover.jpg',
							},
						],
					}
				: undefined,
			isFetching: false,
			isError: false,
		};
	},
}));

// 모킹: 서재 데이터 - 이미 등록된 책 한 권 (예전 네이버 형식 BookId)
jest.mock('@/entities/archive/api/useGetReadingLog', () => ({
	__esModule: true,
	useGetReadingLog: () => ({
		data: {
			data: [
				{
					BookId: '8937460440 9788937460449',
					BookTitle: '데미안',
					BookAuthor: '헤르만 헤세',
					BookPublisher: '민음사',
					BookPublishedDate: '20000101',
					Category: 'literature-arts',
					LastUpdated: '100',
					Contents: [{ SentenceID: 'a', Content: '문장', Timestamp: 100 }],
				},
			],
		},
	}),
}));

const validForm = {
	bookTitle: 'Title',
	bookIsbn: '9781234567897',
	category: 'literature-arts',
	sentence: 'A sample sentence',
	bookAuthor: 'Author Name',
	bookPublisher: 'Publisher Name',
	bookPublishedDate: '19990927',
};

describe('useBookEnrollment hook', () => {
	beforeEach(() => {
		mockMutate.mockReset();
		mockSearchCalls.length = 0;
	});

	it('처음에는 검색 전 상태이고 최근 읽은 책을 보여준다', () => {
		const { result } = renderHook(() => useBookEnrollment());
		expect(result.current.searchQuery).toBe('');
		expect(result.current.searchResults).toEqual([]);
		expect(result.current.selectedBook).toBeNull();
		expect(result.current.recentBooks.map(book => book.BookId)).toEqual([
			'8937460440 9788937460449',
		]);
		expect(result.current.mutationLoading).toBe(false);
	});

	it('검색어 없이 검색하면 안내 문구를 보이고 조회하지 않는다', () => {
		const { result } = renderHook(() => useBookEnrollment());
		act(() => {
			result.current.setSearchInput('   ');
		});
		act(() => {
			result.current.handleSearch();
		});
		expect(result.current.searchMessage).toBe('검색어를 입력해 주세요.');
		expect(result.current.searchQuery).toBe('');
	});

	it('검색 버튼/Enter로 검색어를 확정해야 조회한다', () => {
		const { result } = renderHook(() => useBookEnrollment());
		act(() => {
			result.current.setSearchInput(' 테스트 ');
		});
		expect(result.current.searchQuery).toBe('');
		act(() => {
			result.current.handleSearch();
		});
		expect(result.current.searchQuery).toBe('테스트');
		expect(mockSearchCalls).toContain('테스트');
		expect(result.current.searchResults).toHaveLength(1);
	});

	it('검색 결과에서 고른 새 책은 ISBN13으로 저장하고 검색을 닫는다', () => {
		const { result } = renderHook(() => useBookEnrollment());
		act(() => {
			result.current.setSearchInput('테스트');
		});
		act(() => {
			result.current.handleSearch();
		});
		act(() => {
			result.current.handleSelectBook({
				title: '새 책',
				isbn: '1234567890 9781234567897',
				publisher: '출판사',
				author: '',
				pubdate: '',
				image: 'https://example.com/new.jpg',
			});
		});
		expect(result.current.getValues('bookIsbn')).toBe('9781234567897');
		expect(result.current.getValues('bookAuthor')).toBe('작가 미상');
		expect(result.current.selectedBook).toMatchObject({
			title: '새 책',
			image: 'https://example.com/new.jpg',
		});
		expect(result.current.searchQuery).toBe('');
		expect(result.current.searchInput).toBe('');
	});

	it('서재에 있는 책을 검색으로 고르면 기존 BookId와 카테고리를 이어서 쓴다', () => {
		const { result } = renderHook(() => useBookEnrollment());
		act(() => {
			result.current.handleSelectBook({
				title: '데미안',
				// 카카오 형식 (같은 책의 13자리 ISBN 포함)
				isbn: '89374604XX 9788937460449',
				publisher: '민음사',
				author: '헤르만 헤세',
				pubdate: '20000101',
			});
		});
		expect(result.current.getValues('bookIsbn')).toBe(
			'8937460440 9788937460449',
		);
		expect(result.current.getValues('category')).toBe('literature-arts');
		expect(result.current.selectedBook?.sentenceCount).toBe(1);
	});

	it('최근 읽은 책을 고르면 책 정보와 카테고리를 채운다', () => {
		const { result } = renderHook(() => useBookEnrollment());
		act(() => {
			result.current.handleSelectRecent(result.current.recentBooks[0]);
		});
		expect(result.current.getValues('bookTitle')).toBe('데미안');
		expect(result.current.getValues('category')).toBe('literature-arts');
		expect(result.current.selectedBook?.bookId).toBe(
			'8937460440 9788937460449',
		);
	});

	it('다른 책 고르기는 책 선택을 해제한다', () => {
		const { result } = renderHook(() => useBookEnrollment());
		act(() => {
			result.current.handleSelectRecent(result.current.recentBooks[0]);
		});
		act(() => {
			result.current.clearBook();
		});
		expect(result.current.selectedBook).toBeNull();
		expect(result.current.getValues('bookTitle')).toBe('');
		expect(result.current.getValues('bookIsbn')).toBe('');
		expect(result.current.getValues('category')).toBe('');
	});

	it('서재에서 넘어온 책으로 시작한다', () => {
		const { result } = renderHook(() =>
			useBookEnrollment({
				BookId: '9788937460449',
				BookTitle: '데미안',
				BookAuthor: '헤르만 헤세',
				BookPublisher: '민음사',
				BookPublishedDate: '20000101',
				Category: 'literature-arts',
				Contents: [{}, {}],
			}),
		);
		expect(result.current.selectedBook).toMatchObject({
			bookId: '9788937460449',
			sentenceCount: 2,
		});
		expect(result.current.getValues('category')).toBe('literature-arts');
	});

	it('등록에 성공하면 구절 입력창만 비우고 완료 팝업을 띄운다', () => {
		mockMutate.mockImplementation((_data, options) => options.onSuccess());
		const { result } = renderHook(() => useBookEnrollment());
		act(() => {
			result.current.handleSelectRecent(result.current.recentBooks[0]);
			result.current.setValue('sentence', validForm.sentence);
		});
		act(() => {
			result.current.onSubmit(validForm);
		});

		expect(mockMutate).toHaveBeenCalledWith(validForm, expect.any(Object));
		expect(result.current.getValues('sentence')).toBe('');
		// 같은 책을 이어서 기록할 수 있게 책 정보는 유지하고 문장 수만 늘림
		expect(result.current.getValues('bookTitle')).toBe('데미안');
		expect(result.current.selectedBook?.sentenceCount).toBe(2);
		expect(result.current.savedSentence).toEqual({
			bookTitle: 'Title',
			sentence: 'A sample sentence',
		});
		expect(result.current.submitError).toBeUndefined();

		act(() => {
			result.current.closeSuccess();
		});
		expect(result.current.savedSentence).toBeNull();
	});

	it('등록에 실패하면 쓴 문장을 그대로 두고 안내한다', () => {
		mockMutate.mockImplementation((_data, options) => options.onError());
		const { result } = renderHook(() => useBookEnrollment());
		act(() => {
			result.current.setValue('sentence', validForm.sentence);
		});
		act(() => {
			result.current.onSubmit(validForm);
		});

		expect(result.current.getValues('sentence')).toBe(validForm.sentence);
		expect(result.current.savedSentence).toBeNull();
		expect(result.current.submitError).toMatch('등록하지 못했어요');
	});
});
