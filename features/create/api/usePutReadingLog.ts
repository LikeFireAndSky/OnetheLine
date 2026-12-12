import { api } from '@/shared/api/apiUtils';
import { invalidateLogQueries } from '@/shared/api/invalidateLogQueries';
import { useMutation, useQueryClient } from '@tanstack/react-query';

export type PutReadingLogInput = {
	bookTitle: string;
	bookIsbn: string;
	category: string;
	sentence: string;
	bookAuthor: string;
	bookPublisher: string;
	bookPublishedDate: string;
};

export const usePutReadingLog = () => {
	const queryClient = useQueryClient();

	// userId는 서버가 세션에서 추출하므로 요청 본문에 포함하지 않습니다.
	const putReadingLog = async (data: PutReadingLogInput) => {
		const response = await api.post('/log/enrollment', data);
		return response.data;
	};

	return useMutation({
		mutationKey: ['putReadingLog'],
		mutationFn: putReadingLog,
		// 성공/실패 안내는 화면(기록하기 폼)에서 처리
		onSuccess: () => invalidateLogQueries(queryClient),
		// 응답만 늦게 온 경우 같은 문장이 두 번 저장될 수 있으므로 재시도하지 않음
		retry: 0,
	});
};
