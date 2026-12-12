'use client';

import React, { useMemo } from 'react';
import { MagnifyingGlassIcon, XMarkIcon } from '@heroicons/react/24/outline';
import BookCover from '@/shared/ui/BookCover';
import { normalizeIsbn } from '@/shared/lib/isbn';
import { useBookCovers } from '@/features/shelf/api/useBookCovers';
import { RecentBooksShelf } from '@/features/shelf/ui/RecentBooks';
import type { RecentBook } from '@/features/shelf/lib/recentBooks';
import type { BookSearchResult } from '../model/useBookEnrollment';

// 검색 중 자리 표시
const ResultSkeleton = () => (
	<ul
		aria-hidden
		className="space-y-2 animate-pulse"
	>
		{Array.from({ length: 3 }, (_, index) => (
			<li
				key={index}
				className="flex items-center gap-3 rounded-sm border border-rule px-3 py-2.5"
			>
				<div className="h-14 w-10 shrink-0 rounded-[2px] bg-hanji-deep" />
				<div className="flex-1 space-y-2">
					<div className="h-3.5 w-3/4 rounded-sm bg-hanji-deep" />
					<div className="h-3 w-1/2 rounded-sm bg-hanji-deep" />
				</div>
			</li>
		))}
	</ul>
);

/**
 * 책 고르기: 검색창 + (검색 결과 또는 최근 읽은 책)
 */
const BookPicker = ({
	searchInput,
	onSearchInputChange,
	onSearch,
	searchMessage,
	searchQuery,
	searchResults,
	isSearching,
	isSearchError,
	onCloseSearch,
	onSelectBook,
	recentBooks,
	onSelectRecent,
}: {
	searchInput: string;
	onSearchInputChange: (value: string) => void;
	onSearch: () => void;
	searchMessage?: string;
	searchQuery: string;
	searchResults: BookSearchResult[];
	isSearching: boolean;
	isSearchError: boolean;
	onCloseSearch: () => void;
	onSelectBook: (book: BookSearchResult) => void;
	recentBooks: RecentBook[];
	onSelectRecent: (book: RecentBook) => void;
}) => {
	const recentIsbns = useMemo(
		() =>
			recentBooks
				.map(book => normalizeIsbn(book.BookId))
				.filter((isbn): isbn is string => isbn !== null),
		[recentBooks],
	);
	const { data: covers } = useBookCovers(recentIsbns);

	return (
		<div>
			{/* 검색창 (기록 폼 안에 있으므로 Enter가 폼 제출이 되지 않게 막음) */}
			<div
				role="search"
				className="flex gap-2"
			>
				<div className="relative min-w-0 flex-1">
					<MagnifyingGlassIcon
						aria-hidden
						className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-faint"
					/>
					<input
						type="search"
						enterKeyHint="search"
						aria-label="책 검색"
						placeholder="책 제목이나 저자로 검색"
						value={searchInput}
						onChange={event => onSearchInputChange(event.target.value)}
						onKeyDown={event => {
							// 한글 조합 중 Enter는 무시 (마지막 글자가 두 번 입력되는 문제 방지)
							if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
								event.preventDefault();
								onSearch();
							}
						}}
						className="h-11 w-full rounded-sm border border-rule bg-hanji-light pl-10 pr-3 text-[15px] text-ink placeholder:text-ink-faint focus:border-ink focus:outline-none focus:ring-2 focus:ring-ink/20"
					/>
				</div>
				<button
					type="button"
					onClick={onSearch}
					className="btn-ink h-11 w-auto shrink-0 px-4 text-[14px]"
				>
					검색
				</button>
			</div>
			{searchMessage && (
				<p
					role="alert"
					className="mt-1.5 text-[13px] text-seal"
				>
					{searchMessage}
				</p>
			)}

			{searchQuery ? (
				// 검색 결과
				<div
					className="mt-3"
					aria-live="polite"
				>
					<div className="mb-2 flex items-center justify-between">
						<p className="eyebrow">‘{searchQuery}’ 검색 결과</p>
						<button
							type="button"
							onClick={onCloseSearch}
							className="inline-flex items-center gap-0.5 text-[13px] text-ink-muted hover:text-ink"
						>
							<XMarkIcon
								aria-hidden
								className="h-4 w-4"
							/>
							닫기
						</button>
					</div>
					{isSearching ? (
						<ResultSkeleton />
					) : isSearchError ? (
						<p
							role="alert"
							className="py-3 text-[14px] text-seal"
						>
							검색 중 문제가 생겼어요. 잠시 후 다시 시도해 주세요.
						</p>
					) : searchResults.length === 0 ? (
						<p className="py-3 text-[14px] text-ink-muted">
							검색 결과가 없어요. 제목을 조금 더 자세히 입력해 보세요.
						</p>
					) : (
						<ul className="max-h-[22rem] divide-y divide-rule overflow-y-auto rounded-sm border border-rule bg-hanji-light">
							{searchResults.map((book, index) => (
								<li key={`${book.isbn}-${index}`}>
									<button
										type="button"
										onClick={() => onSelectBook(book)}
										className="group flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors hover:bg-hanji"
									>
										<div className="w-10 shrink-0">
											<BookCover
												src={book.image}
												title={book.title}
												category=""
												titleClassName="text-[8px] line-clamp-3"
												sizes="40px"
											/>
										</div>
										<div className="min-w-0">
											<p className="font-serif text-[15px] font-bold leading-snug text-ink line-clamp-2">
												{/* 판본(리커버·양장 등)을 구분할 수 있게 검색 결과는 제목 전체를 보여줌 */}
												{book.title}
											</p>
											<p className="mt-0.5 text-[13px] text-ink-muted line-clamp-1">
												{[book.author, book.publisher]
													.filter(Boolean)
													.join(' · ')}
											</p>
										</div>
									</button>
								</li>
							))}
						</ul>
					)}
				</div>
			) : (
				recentBooks.length > 0 && (
					// 최근 읽은 책에서 바로 고르기
					<div className="mt-5">
						<p className="eyebrow">최근 읽은 책에서 고르기</p>
						<RecentBooksShelf
							books={recentBooks}
							covers={covers}
							onSelect={onSelectRecent}
						/>
					</div>
				)
			)}
		</div>
	);
};

export default BookPicker;
