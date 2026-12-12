import { api } from '@/shared/api/apiUtils';
import { invalidateLogQueries } from '@/shared/api/invalidateLogQueries';
import { useMutation, useQueryClient } from '@tanstack/react-query';

export type UpdateSentenceInput = {
	bookIsbn: string;
	sentenceId: string;
	content: string;
};

/**
 * 문장 수정 (PATCH /api/log/sentence)
 */
export const useUpdateSentence = () => {
	const queryClient = useQueryClient();

	return useMutation({
		mutationKey: ['updateSentence'],
		mutationFn: async (input: UpdateSentenceInput) => {
			const response = await api.patch('/log/sentence', input);
			return response.data;
		},
		onSuccess: () => invalidateLogQueries(queryClient),
		retry: 0,
	});
};
