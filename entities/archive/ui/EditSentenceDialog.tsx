'use client';

import React, { useId, useState } from 'react';
import { isAxiosError } from 'axios';
import {
	Dialog,
	DialogHeader,
	DialogBody,
	DialogFooter,
} from '@material-tailwind/react';
import { PencilSquareIcon } from '@heroicons/react/24/outline';
import SentenceTextarea, {
	SENTENCE_MAX_LENGTH,
	SENTENCE_MIN_LENGTH,
} from '@/shared/ui/SentenceTextarea';
import { useUpdateSentence } from '../api/useUpdateSentence';

const getErrorMessage = (error: unknown) => {
	if (isAxiosError(error) && error.response?.status === 409) {
		return '그 사이 바뀐 문장이에요. 새로고침 후 다시 시도해 주세요.';
	}
	return '수정하지 못했어요. 잠시 후 다시 시도해 주세요.';
};

/**
 * 문장 수정 버튼 + 수정 창
 */
const EditSentenceDialog = ({
	bookIsbn,
	sentenceId,
	content,
}: {
	bookIsbn: string;
	sentenceId: string;
	content: string;
}) => {
	const textareaId = useId();
	const [open, setOpen] = useState(false);
	const [draft, setDraft] = useState(content);
	const [error, setError] = useState<string | undefined>();
	const mutation = useUpdateSentence();

	const trimmed = draft.trim();
	const isUnchanged = trimmed === content.trim();
	const isTooShort = trimmed.length < SENTENCE_MIN_LENGTH;
	const isTooLong = trimmed.length > SENTENCE_MAX_LENGTH;

	const openDialog = () => {
		setDraft(content);
		setError(undefined);
		setOpen(true);
	};

	const closeDialog = () => {
		// 저장 중에는 닫지 않음
		if (!mutation.isPending) setOpen(false);
	};

	const handleSave = () => {
		if (isTooShort) {
			setError(`최소 ${SENTENCE_MIN_LENGTH}글자 이상 입력해주세요.`);
			return;
		}
		if (isTooLong) {
			setError(`최대 ${SENTENCE_MAX_LENGTH}글자까지 입력 가능합니다.`);
			return;
		}
		mutation.mutate(
			{ bookIsbn, sentenceId, content: trimmed },
			{
				onSuccess: () => setOpen(false),
				onError: mutationError => setError(getErrorMessage(mutationError)),
			},
		);
	};

	return (
		<>
			<button
				type="button"
				onClick={openDialog}
				aria-label="문장 수정"
				className="inline-flex h-9 w-9 items-center justify-center rounded-sm text-ink-muted transition-colors hover:bg-hanji-deep hover:text-ink"
			>
				<PencilSquareIcon
					aria-hidden
					className="w-5 h-5"
				/>
			</button>
			<Dialog
				open={open}
				handler={closeDialog}
				size="sm"
				className="rounded-sm bg-hanji-light"
			>
				<DialogHeader className="flex flex-col items-start gap-0.5 px-5 pb-2">
					<h2 className="font-serif text-[19px] font-bold text-ink">
						문장 수정
					</h2>
					<p className="font-sans text-[14px] font-normal text-ink-muted">
						기록한 날짜는 그대로 유지돼요.
					</p>
				</DialogHeader>
				<DialogBody className="px-5 py-2">
					<label
						htmlFor={textareaId}
						className="sr-only"
					>
						수정할 문장
					</label>
					<SentenceTextarea
						id={textareaId}
						value={draft}
						length={trimmed.length}
						error={error}
						autoFocus
						onChange={event => {
							setDraft(event.target.value);
							setError(undefined);
						}}
					/>
				</DialogBody>
				<DialogFooter className="grid grid-cols-2 gap-2 px-5">
					<button
						type="button"
						onClick={closeDialog}
						disabled={mutation.isPending}
						className="btn-line h-11"
					>
						취소
					</button>
					<button
						type="button"
						onClick={handleSave}
						disabled={mutation.isPending || isUnchanged}
						className="btn-ink h-11"
					>
						{mutation.isPending ? '저장 중...' : '저장'}
					</button>
				</DialogFooter>
			</Dialog>
		</>
	);
};

export default EditSentenceDialog;
