import { api } from '@/shared/api/apiUtils';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { invalidateLogQueries } from '@/shared/api/invalidateLogQueries';

const useDeleteLog = () => {
	const queryClient = useQueryClient();

	const deleteLog = async (bookIsbn?: string, sentenceId?: string) => {
		const response = await api.delete('/log/log', {
			params: {
				bookIsbn,
				sentenceId,
			},
		});
		return response.data;
	};

	const mutation = useMutation({
		mutationKey: ['deleteReadingLog'],
		mutationFn: ({
			bookIsbn,
			sentenceId,
		}: {
			bookIsbn: string;
			sentenceId: string;
		}) => deleteLog(bookIsbn, sentenceId),

		// 삭제 후 홈·서재·통계를 함께 새로고침
		onSuccess: () => invalidateLogQueries(queryClient),

		onError: error => {},

		retry: 1,
	});

	return mutation;
};

export default useDeleteLog;
