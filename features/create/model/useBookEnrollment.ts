import { zodResolver } from '@hookform/resolvers/zod';
import { useCallback, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { BookFormValues, bookSchema } from '../config/bookEnrollmentConfig';
import { usePutReadingLog } from '../api/usePutReadingLog';
import { useGetBookInfo } from '../api/useGetBookInfo';
import { BookData } from '@/shared/share/BookDataContext';
import { useGetReadingLog } from '@/entities/archive/api/useGetReadingLog';
import {
	getRecentBooks,
	type RecentBook,
	type ShelfLogSource,
} from '@/features/shelf/lib/recentBooks';
import { resolveBookId } from '../lib/resolveBookId';

// 책 검색 결과 항목 (/api/books/search가 돌려주는 형식)
export type BookSearchResult = {
	title: string;
	author: string;
	publisher: string;
	isbn: string;
	pubdate: string;
	image?: string;
};

// 화면에 보여줄 선택한 책
export type SelectedBook = {
	bookId: string;
	title: string;
	author: string;
	publisher: string;
	category?: string;
	image?: string | null;
	// 이미 서재에 있는 책이면 기록된 문장 수
	sentenceCount?: number;
};

// 방금 등록한 문장 (완료 팝업에 표시)
export type SavedSentence = {
	bookTitle: string;
	sentence: string;
};

const RECENT_BOOK_LIMIT = 6;
const UNKNOWN_AUTHOR = '작가 미상';

const useBookEnrollment = (bookData?: BookData) => {
	const mutation = usePutReadingLog();

	// 서재 데이터: 최근 읽은 책 목록, 이미 있는 책인지 확인 (홈/서재와 캐시 공유)
	const { data: readingLog } = useGetReadingLog();
	const libraryBooks = useMemo<ShelfLogSource[]>(
		() => readingLog?.data ?? [],
		[readingLog],
	);
	const recentBooks = useMemo(
		() => getRecentBooks(libraryBooks, RECENT_BOOK_LIMIT),
		[libraryBooks],
	);

	// 검색: 입력 중인 검색어와 실제로 검색한 검색어를 분리 (검색 버튼/Enter로 확정)
	const [searchInput, setSearchInput] = useState('');
	const [searchQuery, setSearchQuery] = useState('');
	const [searchMessage, setSearchMessage] = useState<string>();
	const {
		data: searchData,
		isFetching: isSearching,
		isError: isSearchError,
	} = useGetBookInfo(searchQuery);
	const searchResults: BookSearchResult[] = searchData?.items ?? [];

	// 선택한 책 (서재/최근 읽은 책에서 넘어왔다면 그 책으로 시작)
	const [selectedBook, setSelectedBook] = useState<SelectedBook | null>(() =>
		bookData?.BookId
			? {
					bookId: bookData.BookId,
					title: bookData.BookTitle,
					author: bookData.BookAuthor,
					publisher: bookData.BookPublisher ?? '',
					category: bookData.Category,
					sentenceCount: bookData.Contents?.length,
				}
			: null,
	);

	const [submitError, setSubmitError] = useState<string>();
	const [savedSentence, setSavedSentence] = useState<SavedSentence | null>(
		null,
	);

	const {
		handleSubmit,
		register,
		watch,
		formState: { errors },
		setValue,
		getValues,
		clearErrors,
	} = useForm<BookFormValues>({
		resolver: zodResolver(bookSchema),
		defaultValues: {
			bookTitle: bookData?.BookTitle || '',
			bookIsbn: bookData?.BookId || '',
			category: bookData?.Category || '',
			sentence: '',
			bookAuthor: bookData?.BookAuthor || '',
			bookPublisher: bookData?.BookPublisher || '',
			bookPublishedDate: bookData?.BookPublishedDate || '',
		},
	});

	/**
	 * 검색 실행 (검색 버튼 또는 Enter)
	 */
	const handleSearch = useCallback(() => {
		const query = searchInput.trim();
		if (!query) {
			setSearchMessage('검색어를 입력해 주세요.');
			return;
		}
		setSearchMessage(undefined);
		setSearchQuery(query);
	}, [searchInput]);

	/**
	 * 검색 결과 닫기 (최근 읽은 책 목록으로 돌아감)
	 */
	const closeSearch = useCallback(() => {
		setSearchQuery('');
		setSearchMessage(undefined);
	}, []);

	// 폼에 책 정보 채우기
	const fillBook = useCallback(
		(book: {
			bookId: string;
			title: string;
			author: string;
			publisher: string;
			pubdate: string;
			category?: string;
		}) => {
			setValue('bookTitle', book.title);
			setValue('bookIsbn', book.bookId);
			setValue('bookAuthor', book.author || UNKNOWN_AUTHOR);
			setValue('bookPublisher', book.publisher);
			setValue('bookPublishedDate', book.pubdate);
			if (book.category) setValue('category', book.category);
			clearErrors(['bookTitle', 'bookIsbn', 'bookAuthor', 'category']);
		},
		[setValue, clearErrors],
	);

	/**
	 * 검색 결과에서 책 고르기
	 * - 서재에 같은 ISBN의 책이 있으면 기존 BookId와 카테고리를 이어서 사용
	 */
	const handleSelectBook = useCallback(
		(book: BookSearchResult) => {
			const { bookId, existingBook } = resolveBookId(
				book.isbn ?? '',
				libraryBooks,
			);
			const author = book.author?.length > 0 ? book.author : UNKNOWN_AUTHOR;
			fillBook({
				bookId,
				title: book.title,
				author,
				publisher: book.publisher ?? '',
				pubdate: book.pubdate ?? '',
				category: existingBook?.Category,
			});
			setSelectedBook({
				bookId,
				title: book.title,
				author,
				publisher: book.publisher ?? '',
				category: existingBook?.Category,
				image: book.image || null,
				sentenceCount: existingBook?.Contents?.length,
			});
			setSearchQuery('');
			setSearchInput('');
		},
		[fillBook, libraryBooks],
	);

	/**
	 * 최근 읽은 책에서 고르기
	 */
	const handleSelectRecent = useCallback(
		(book: RecentBook) => {
			fillBook({
				bookId: book.BookId,
				title: book.BookTitle,
				author: book.BookAuthor,
				publisher: book.BookPublisher ?? '',
				pubdate: book.BookPublishedDate ?? '',
				category: book.Category,
			});
			setSelectedBook({
				bookId: book.BookId,
				title: book.BookTitle,
				author: book.BookAuthor || UNKNOWN_AUTHOR,
				publisher: book.BookPublisher ?? '',
				category: book.Category,
				sentenceCount: book.sentenceCount,
			});
		},
		[fillBook],
	);

	/**
	 * 다른 책 고르기 (선택 해제)
	 */
	const clearBook = useCallback(() => {
		fillBook({
			bookId: '',
			title: '',
			author: '',
			publisher: '',
			pubdate: '',
		});
		setValue('bookAuthor', '');
		setValue('category', '');
		setSelectedBook(null);
	}, [fillBook, setValue]);

	/**
	 * 등록: 성공했을 때만 구절 입력창을 비우고 완료 팝업을 띄움
	 * - 책과 카테고리는 그대로 두어 같은 책의 문장을 이어서 기록할 수 있게 함
	 * - 실패하면 쓴 문장을 그대로 두고 안내만 표시
	 */
	const onSubmit = useCallback(
		(data: BookFormValues) => {
			setSubmitError(undefined);
			mutation.mutate(
				{
					bookTitle: data.bookTitle,
					bookIsbn: data.bookIsbn,
					category: data.category,
					sentence: data.sentence,
					bookAuthor: data.bookAuthor,
					bookPublisher: data.bookPublisher,
					bookPublishedDate: data.bookPublishedDate,
				},
				{
					onSuccess: () => {
						setValue('sentence', '');
						clearErrors('sentence');
						setSelectedBook(prev =>
							prev
								? {
										...prev,
										category: data.category,
										sentenceCount: (prev.sentenceCount ?? 0) + 1,
									}
								: prev,
						);
						setSavedSentence({
							bookTitle: data.bookTitle,
							sentence: data.sentence,
						});
					},
					onError: () => {
						setSubmitError(
							'등록하지 못했어요. 쓴 문장은 그대로 두었으니 잠시 후 다시 시도해 주세요.',
						);
					},
				},
			);
		},
		[mutation, setValue, clearErrors],
	);

	const closeSuccess = useCallback(() => setSavedSentence(null), []);

	return {
		// 폼
		register,
		handleSubmit,
		onSubmit,
		errors,
		watch,
		setValue,
		getValues,
		// 검색
		searchInput,
		setSearchInput,
		searchQuery,
		searchMessage,
		handleSearch,
		closeSearch,
		searchResults,
		isSearching,
		isSearchError,
		// 책 선택
		selectedBook,
		recentBooks,
		handleSelectBook,
		handleSelectRecent,
		clearBook,
		// 등록
		mutationLoading: mutation.isPending,
		submitError,
		savedSentence,
		closeSuccess,
	};
};

export default useBookEnrollment;
