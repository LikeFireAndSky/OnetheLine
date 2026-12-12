import React from 'react';
import Image from 'next/image';
import { getCategoryHex } from '@/features/create/config/bookEnrollmentConfig';

/**
 * 책 표지 (표지를 찾지 못하면 카테고리 색 천 표지에 제목을 적어 대신 보여줌)
 * - 크기는 감싸는 요소의 너비를 따름 (2:3 비율)
 */
const BookCover = ({
	src,
	title,
	category,
	titleClassName = 'text-[12px] line-clamp-4',
	sizes = '96px',
}: {
	src: string | null | undefined;
	title: string;
	category: string;
	titleClassName?: string;
	sizes?: string;
}) => {
	const coverFrame =
		'relative aspect-[2/3] w-full overflow-hidden rounded-[2px] shadow-[2px_4px_10px_-5px_rgba(31,29,26,0.55)] transition-transform duration-200 group-hover:-translate-y-0.5';

	if (src) {
		return (
			<div className={`${coverFrame} border border-rule bg-hanji-deep`}>
				<Image
					src={src}
					alt=""
					fill
					sizes={sizes}
					unoptimized
					referrerPolicy="no-referrer"
					className="object-cover"
				/>
			</div>
		);
	}

	return (
		<div
			className={`${coverFrame} flex items-center justify-center px-1.5 text-center`}
			style={{ backgroundColor: getCategoryHex(category) }}
		>
			{/* 책등 선 */}
			<span
				aria-hidden
				className="absolute inset-y-0 left-1.5 w-px bg-hanji-light/30"
			/>
			<span
				className={`font-serif font-bold leading-snug text-hanji-light ${titleClassName}`}
			>
				{title}
			</span>
		</div>
	);
};

export default BookCover;
