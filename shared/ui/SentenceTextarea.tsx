import React, { forwardRef } from 'react';

export const SENTENCE_MIN_LENGTH = 2;
export const SENTENCE_MAX_LENGTH = 500;

type SentenceTextareaProps =
	React.TextareaHTMLAttributes<HTMLTextAreaElement> & {
		// 지금까지 입력한 글자 수 (글자 수 표시용)
		length: number;
		error?: string;
	};

/**
 * 구절 입력란 (기록하기, 문장 수정에서 함께 사용)
 * - 바탕체로 실제 카드에 보일 모습과 맞추고, 아래에 글자 수와 오류를 표시
 */
const SentenceTextarea = forwardRef<HTMLTextAreaElement, SentenceTextareaProps>(
	({ length, error, className = '', id, ...props }, ref) => {
		const isOver = length > SENTENCE_MAX_LENGTH;
		const hintId = id ? `${id}-hint` : undefined;

		return (
			<div>
				<textarea
					ref={ref}
					id={id}
					rows={6}
					aria-invalid={!!error || isOver}
					aria-describedby={hintId}
					className={`block w-full resize-y rounded-sm border bg-hanji-light px-4 py-3 font-serif text-[17px] leading-[1.8] text-ink placeholder:font-sans placeholder:text-[15px] placeholder:text-ink-faint focus:outline-none focus:ring-2 focus:ring-ink/20 ${
						error || isOver
							? 'border-seal focus:border-seal'
							: 'border-rule focus:border-ink'
					} ${className}`}
					{...props}
				/>
				<div
					id={hintId}
					className="mt-1.5 flex items-start justify-between gap-3 text-[13px]"
				>
					<p
						role={error ? 'alert' : undefined}
						className="text-seal"
					>
						{error}
					</p>
					<p
						className={`shrink-0 tabular-nums ${
							isOver ? 'text-seal' : 'text-ink-muted'
						}`}
					>
						{length} / {SENTENCE_MAX_LENGTH}
					</p>
				</div>
			</div>
		);
	},
);

SentenceTextarea.displayName = 'SentenceTextarea';

export default SentenceTextarea;
