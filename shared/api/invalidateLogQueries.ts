import type { QueryClient } from '@tanstack/react-query';

/**
 * 문장을 등록·수정·삭제한 뒤 관련 화면 데이터를 함께 새로 고침
 * - 홈(오늘의 구절, 책/구절 수), 서재·최근 읽은 책·기록 달력, 통계 차트
 */
export const invalidateLogQueries = (queryClient: QueryClient) =>
	Promise.all([
		queryClient.invalidateQueries({ queryKey: ['getReadingLog'] }),
		queryClient.invalidateQueries({ queryKey: ['getLine'] }),
		queryClient.invalidateQueries({ queryKey: ['stat'] }),
	]);
