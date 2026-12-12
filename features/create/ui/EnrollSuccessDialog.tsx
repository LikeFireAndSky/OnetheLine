'use client';

import React from 'react';
import { Dialog, DialogFooter } from '@material-tailwind/react';
import { CheckIcon } from '@heroicons/react/24/outline';
import { removeParentheses } from '@/shared/lib/utils';
import type { SavedSentence } from '../model/useBookEnrollment';

/**
 * 등록 완료 팝업
 */
const EnrollSuccessDialog = ({
	saved,
	onContinue,
	onViewArchive,
}: {
	saved: SavedSentence | null;
	onContinue: () => void;
	onViewArchive: () => void;
}) => (
	<Dialog
		open={!!saved}
		handler={onContinue}
		size="sm"
		className="rounded-sm bg-hanji-light"
	>
		<div
			role="status"
			className="flex flex-col items-center px-6 pt-8 pb-2 text-center"
		>
			<span className="flex h-12 w-12 items-center justify-center rounded-full bg-seal-wash text-seal">
				<CheckIcon
					aria-hidden
					className="h-6 w-6"
				/>
			</span>
			<h2 className="mt-4 font-serif text-[20px] font-bold text-ink">
				등록이 완료됐습니다
			</h2>
			{saved && (
				<>
					<p className="mt-1 text-[14px] text-ink-muted">
						『{removeParentheses(saved.bookTitle).trim()}』에 한 줄이
						더해졌어요.
					</p>
					<blockquote className="mt-5 w-full whitespace-pre-line border-l-2 border-seal/40 pl-3 text-left font-serif text-[15px] leading-[1.75] text-ink line-clamp-4">
						{saved.sentence}
					</blockquote>
				</>
			)}
		</div>
		{/* 팝업이 열리면 첫 버튼에 포커스가 가므로 주요 동작(계속 기록하기)을 먼저 두고 화면에서는 오른쪽에 배치 */}
		<DialogFooter className="grid grid-cols-2 gap-2 px-6 pb-6">
			<button
				type="button"
				onClick={onContinue}
				className="btn-ink order-2 h-11"
			>
				계속 기록하기
			</button>
			<button
				type="button"
				onClick={onViewArchive}
				className="btn-line order-1 h-11"
			>
				서재에서 보기
			</button>
		</DialogFooter>
	</Dialog>
);

export default EnrollSuccessDialog;
