'use client';

import React, { useId, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Controller } from 'react-hook-form';
import { Option, Select } from '@material-tailwind/react';
import { PencilSquareIcon } from '@heroicons/react/24/outline';
import useBookEnrollment, {
	type SelectedBook,
} from '../model/useBookEnrollment';
import { bookCategoriesKor } from '../config/bookEnrollmentConfig';
import { BookData } from '@/shared/share/BookDataContext';
import BookCover from '@/shared/ui/BookCover';
import SentenceTextarea from '@/shared/ui/SentenceTextarea';
import { normalizeIsbn } from '@/shared/lib/isbn';
import { removeParentheses } from '@/shared/lib/utils';
import { useBookCovers } from '@/features/shelf/api/useBookCovers';
import BookPicker from './BookPicker';
import EnrollSuccessDialog from './EnrollSuccessDialog';

// 입력 오류 문구
const FieldError = ({ message }: { message?: string }) =>
	message ? (
		<p
			role="alert"
			className="mt-1.5 text-[13px] text-seal"
		>
			{message}
		</p>
	) : null;

// 단계 구역 (1 책 → 2 분류 → 3 구절)
const Step = ({
	number,
	title,
	titleId,
	children,
}: {
	number: number;
	title: string;
	titleId?: string;
	children: React.ReactNode;
}) => (
	<section className="border-b border-rule py-5 first:pt-0 last:border-b-0 last:pb-0">
		<h2
			id={titleId}
			className="flex items-center gap-2 font-serif text-[16px] font-bold text-ink"
		>
			<span
				aria-hidden
				className="flex h-6 w-6 items-center justify-center rounded-full bg-ink font-sans text-[12px] font-bold text-hanji-light"
			>
				{number}
			</span>
			{title}
		</h2>
		<div className="mt-3">{children}</div>
	</section>
);

// 고른 책 카드
const SelectedBookCard = ({
	book,
	category,
	onChange,
}: {
	book: SelectedBook;
	category: string;
	onChange: () => void;
}) => {
	// 검색 결과에 표지가 없던 책(서재·최근 읽은 책에서 고른 책)은 ISBN으로 표지를 찾음
	const isbn = book.image ? null : normalizeIsbn(book.bookId);
	const { data: covers } = useBookCovers(isbn ? [isbn] : []);
	const coverSrc = book.image ?? (isbn ? covers?.[isbn] : null);
	const title = removeParentheses(book.title).trim() || book.title;

	return (
		<div className="flex items-start gap-3 rounded-sm border border-rule bg-hanji p-3">
			<div className="w-14 shrink-0">
				<BookCover
					src={coverSrc}
					title={title}
					category={category || book.category || ''}
					titleClassName="text-[9px] line-clamp-4"
					sizes="56px"
				/>
			</div>
			<div className="min-w-0 flex-1">
				<p className="font-serif text-[16px] font-bold leading-snug text-ink line-clamp-2">
					{title}
				</p>
				<p className="mt-0.5 text-[13px] text-ink-muted line-clamp-1">
					{[book.author, book.publisher].filter(Boolean).join(' · ')}
				</p>
				{!!book.sentenceCount && (
					<p className="mt-1 text-[12px] text-ink-muted">
						서재에 {book.sentenceCount}줄 기록됨
					</p>
				)}
			</div>
			<button
				type="button"
				onClick={onChange}
				className="shrink-0 rounded-sm px-2 py-1 text-[13px] text-ink-muted underline-offset-4 hover:text-ink hover:underline"
			>
				다른 책
			</button>
		</div>
	);
};

const BookEnrollment = ({ bookData }: { bookData?: BookData }) => {
	const {
		control,
		register,
		handleSubmit,
		onSubmit,
		errors,
		watch,
		searchInput,
		setSearchInput,
		searchQuery,
		searchMessage,
		handleSearch,
		closeSearch,
		searchResults,
		isSearching,
		isSearchError,
		selectedBook,
		handleSelectBook,
		clearBook,
		mutationLoading,
		submitError,
		savedSentence,
		closeSuccess,
	} = useBookEnrollment(bookData);

	const router = useRouter();
	const sentenceId = useId();
	const sentenceRef = useRef<HTMLTextAreaElement | null>(null);
	const { ref: registerSentenceRef, ...sentenceField } = register('sentence');
	const sentence = watch('sentence') ?? '';
	const category = watch('category');

	// 책을 고르면 바로 구절을 입력할 수 있게 커서를 옮김
	const focusSentence = () =>
		requestAnimationFrame(() => sentenceRef.current?.focus());

	return (
		<>
			<form
				onSubmit={handleSubmit(onSubmit)}
				noValidate
				className="paper w-full px-5 pt-5 pb-6"
			>
				<Step
					number={1}
					title="어떤 책인가요?"
				>
					{selectedBook ? (
						<SelectedBookCard
							book={selectedBook}
							category={category}
							onChange={clearBook}
						/>
					) : (
						<BookPicker
							searchInput={searchInput}
							onSearchInputChange={setSearchInput}
							onSearch={handleSearch}
							searchMessage={searchMessage}
							searchQuery={searchQuery}
							searchResults={searchResults}
							isSearching={isSearching}
							isSearchError={isSearchError}
							onCloseSearch={closeSearch}
							onSelectBook={book => {
								handleSelectBook(book);
								focusSentence();
							}}
						/>
					)}
					<FieldError message={errors.bookTitle?.message} />
				</Step>

				<Step
					number={2}
					title="어떤 분야의 책인가요?"
				>
					{/* 카테고리: 선택 목록 (서재에 있는 책을 고르면 기존 카테고리가 자동으로 선택됨) */}
					<Controller
						name="category"
						control={control}
						render={({ field }) => (
							<Select
								color="gray"
								label="책 카테고리"
								{...field}
								placeholder="카테고리를 선택하세요"
								menuProps={{ className: 'bg-hanji-light' }}
							>
								{bookCategoriesKor.map(item => (
									<Option
										key={item.type}
										value={item.type}
										className="w-full flex justify-between"
									>
										<div className="w-full flex justify-between items-center gap-2 text-ink">
											<p>{item.kor}</p>
											<p
												aria-hidden
												className={`w-3 h-3 rounded-full ${item.color}`}
											/>
										</div>
									</Option>
								))}
							</Select>
						)}
					/>
					<FieldError message={errors.category?.message} />
				</Step>

				<Step
					number={3}
					title="마음에 남은 구절"
				>
					<label
						htmlFor={sentenceId}
						className="sr-only"
					>
						마음에 남은 구절
					</label>
					<SentenceTextarea
						id={sentenceId}
						placeholder="책 속 문장을 그대로 옮겨 적어 보세요."
						length={sentence.trim().length}
						error={errors.sentence?.message}
						// 최근 읽은 책/서재에서 책을 골라 들어오면 바로 입력할 수 있게 커서를 둠
						autoFocus={!!bookData?.BookId}
						{...sentenceField}
						ref={element => {
							registerSentenceRef(element);
							sentenceRef.current = element;
						}}
					/>
				</Step>

				{submitError && (
					<p
						role="alert"
						className="mt-5 rounded-sm border border-seal/30 bg-seal-wash px-3 py-2 text-[14px] text-seal-deep"
					>
						{submitError}
					</p>
				)}

				<button
					type="submit"
					className="btn-ink mt-6"
					disabled={mutationLoading}
				>
					{mutationLoading ? (
						<span className="animate-pulse">기록하는 중...</span>
					) : (
						<>
							<PencilSquareIcon
								aria-hidden
								className="w-5 h-5"
							/>
							기록하기
						</>
					)}
				</button>
			</form>

			<EnrollSuccessDialog
				saved={savedSentence}
				onContinue={() => {
					closeSuccess();
					focusSentence();
				}}
				onViewArchive={() => {
					closeSuccess();
					router.push('/line');
				}}
			/>
		</>
	);
};

export default BookEnrollment;
